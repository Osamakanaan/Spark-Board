import { and, desc, eq } from 'drizzle-orm'
import { Hono } from 'hono'
import { BILLING_CYCLES, subscriptionPayments, subscriptions, users } from '../../db/schema'
import { isDay, nextRenewal, toDay } from '../../shared/dates'
import { TONES, type Billing, type Payment, type Subscription } from '../../shared/types'
import type { AppEnv } from '../auth'
import { getDb, newId, type Db } from '../db'
import { fail, oneOf, readBody, str } from '../http'

/** The startup's subscriptions and who pays them. Everyone on the team can see and edit. */
export const billingRoutes = new Hono<AppEnv>()

const MAX_CENTS = 100_000_000 // $1,000,000

const toSub = (r: typeof subscriptions.$inferSelect): Subscription => ({
  id: r.id,
  name: r.name,
  amount: r.amount,
  currency: r.currency,
  cycle: r.cycle,
  renewsOn: r.renewsOn,
  payerId: r.payerId,
  tone: oneOf(r.tone, TONES) ?? 'grey',
  note: r.note,
  active: r.active,
  createdAt: r.createdAt,
})

const toPayment = (r: typeof subscriptionPayments.$inferSelect): Payment => ({
  id: r.id,
  subscriptionId: r.subscriptionId,
  payerId: r.payerId,
  amount: r.amount,
  currency: r.currency,
  periodFrom: r.periodFrom,
  paidOn: r.paidOn,
  createdBy: r.createdBy,
  createdAt: r.createdAt,
})

/** Accepts 20, 20.5 or "20.50" (dollars) and answers whole cents, or null. */
function cents(v: unknown): number | null {
  const n = typeof v === 'number' ? v : typeof v === 'string' && v.trim() ? Number(v) : NaN
  if (!Number.isFinite(n) || n <= 0) return null
  const c = Math.round(n * 100)
  return c > 0 && c <= MAX_CENTS ? c : null
}

async function activePerson(db: Db, id: unknown) {
  if (typeof id !== 'string' || !id) return false
  const u = await db.select({ active: users.active }).from(users).where(eq(users.id, id)).get()
  return !!u?.active
}

billingRoutes.get('/billing', async (c) => {
  const db = getDb(c.env.DB)
  const [subs, pays] = await Promise.all([
    db.select().from(subscriptions).all(),
    db.select().from(subscriptionPayments).orderBy(desc(subscriptionPayments.paidOn), desc(subscriptionPayments.createdAt)).limit(200).all(),
  ])
  const out: Billing = {
    subscriptions: subs.map(toSub).sort((a, b) => a.renewsOn.localeCompare(b.renewsOn)),
    payments: pays.map(toPayment),
  }
  return c.json(out)
})

billingRoutes.post('/billing/subscriptions', async (c) => {
  const input = await readBody(c)
  const db = getDb(c.env.DB)
  const name = str(input.name, 80)
  if (!name) return fail(c, 'name_required')
  const amount = cents(input.amount)
  if (amount === null) return fail(c, 'amount_required')
  if (!isDay(input.renewsOn)) return fail(c, 'due_required')
  const payerId = (await activePerson(db, input.payerId)) ? (input.payerId as string) : c.get('me').id
  const [row] = await db
    .insert(subscriptions)
    .values({
      id: newId(),
      name,
      amount,
      cycle: oneOf(input.cycle, BILLING_CYCLES) ?? 'monthly',
      renewsOn: input.renewsOn,
      payerId,
      tone: oneOf(input.tone, TONES) ?? 'grey',
      note: str(input.note, 500),
      createdBy: c.get('me').id,
    })
    .returning()
  return c.json({ subscription: toSub(row) }, 201)
})

billingRoutes.patch('/billing/subscriptions/:id', async (c) => {
  const id = c.req.param('id')
  const input = await readBody(c)
  const db = getDb(c.env.DB)
  const sub = await db.select().from(subscriptions).where(eq(subscriptions.id, id)).get()
  if (!sub) return fail(c, 'not_found', 404)
  const set: Partial<typeof subscriptions.$inferInsert> = {}
  if (input.name !== undefined) {
    const name = str(input.name, 80)
    if (!name) return fail(c, 'name_required')
    set.name = name
  }
  if (input.amount !== undefined) {
    const amount = cents(input.amount)
    if (amount === null) return fail(c, 'amount_required')
    set.amount = amount
  }
  if (input.renewsOn !== undefined) {
    if (!isDay(input.renewsOn)) return fail(c, 'due_required')
    set.renewsOn = input.renewsOn
  }
  const cycle = oneOf(input.cycle, BILLING_CYCLES)
  if (cycle) set.cycle = cycle
  const tone = oneOf(input.tone, TONES)
  if (tone) set.tone = tone
  if (input.note !== undefined) set.note = str(input.note, 500)
  if (input.payerId !== undefined) {
    if (!(await activePerson(db, input.payerId))) return fail(c, 'bad_request')
    set.payerId = input.payerId as string
  }
  if (typeof input.active === 'boolean') set.active = input.active
  if (Object.keys(set).length) await db.update(subscriptions).set(set).where(eq(subscriptions.id, id))
  const row = await db.select().from(subscriptions).where(eq(subscriptions.id, id)).get()
  return c.json({ subscription: toSub(row!) })
})

/** Log that the current renewal was paid (by its payer unless told otherwise) and move it one cycle on. */
billingRoutes.post('/billing/subscriptions/:id/pay', async (c) => {
  const id = c.req.param('id')
  const input = await readBody(c)
  const db = getDb(c.env.DB)
  const sub = await db.select().from(subscriptions).where(eq(subscriptions.id, id)).get()
  if (!sub) return fail(c, 'not_found', 404)
  if (!sub.active) return fail(c, 'bad_request')
  const payerId = input.payerId !== undefined && (await activePerson(db, input.payerId)) ? (input.payerId as string) : sub.payerId
  const paidOn = isDay(input.paidOn) ? input.paidOn : isDay(c.req.query('today')) ? c.req.query('today')! : toDay(new Date())
  const amount = input.amount !== undefined ? cents(input.amount) : sub.amount
  if (amount === null) return fail(c, 'amount_required')
  const [payment] = await db
    .insert(subscriptionPayments)
    .values({
      id: newId(),
      subscriptionId: id,
      payerId,
      amount,
      currency: sub.currency,
      periodFrom: sub.renewsOn,
      paidOn,
      createdBy: c.get('me').id,
    })
    .returning()
  // Only move on if nobody moved it meanwhile.
  await db
    .update(subscriptions)
    .set({ renewsOn: nextRenewal(sub.renewsOn, sub.cycle) })
    .where(and(eq(subscriptions.id, id), eq(subscriptions.renewsOn, sub.renewsOn)))
  const row = await db.select().from(subscriptions).where(eq(subscriptions.id, id)).get()
  return c.json({ subscription: toSub(row!), payment: toPayment(payment) }, 201)
})

/** Undo a payment logged by mistake (whoever logged it, or an admin). Moves the renewal back if it was the latest. */
billingRoutes.delete('/billing/payments/:id', async (c) => {
  const id = c.req.param('id')
  const db = getDb(c.env.DB)
  const me = c.get('me')
  const pay = await db.select().from(subscriptionPayments).where(eq(subscriptionPayments.id, id)).get()
  if (!pay) return fail(c, 'not_found', 404)
  if (pay.createdBy !== me.id && me.role !== 'admin') return fail(c, 'forbidden', 403)
  const sub = await db.select().from(subscriptions).where(eq(subscriptions.id, pay.subscriptionId)).get()
  await db.delete(subscriptionPayments).where(eq(subscriptionPayments.id, id))
  if (sub && sub.renewsOn === nextRenewal(pay.periodFrom, sub.cycle)) {
    await db.update(subscriptions).set({ renewsOn: pay.periodFrom }).where(eq(subscriptions.id, sub.id))
  }
  const row = sub ? await db.select().from(subscriptions).where(eq(subscriptions.id, sub.id)).get() : null
  return c.json({ deleted: id, subscription: row ? toSub(row) : null })
})
