import { asc, eq, ne, and } from 'drizzle-orm'
import { Hono } from 'hono'
import { categories, projects, pushSubscriptions, sessions, tasks, users } from '../../db/schema'
import { TONES, type Bootstrap, type Category, type Person } from '../../shared/types'
import { photoUrl, requireAdmin, toMe, type AppEnv } from '../auth'
import { getDb, newId } from '../db'
import { fail, oneOf, readBody, str } from '../http'
import { hashPassword, MIN_PASSWORD, verifyPassword } from '../password'

export const metaRoutes = new Hono<AppEnv>()

export const toPerson = (u: typeof users.$inferSelect, includeLastSeen = false): Person => ({
  id: u.id,
  name: u.name,
  email: u.email,
  role: u.role,
  color: u.color,
  active: u.active,
  photoUrl: photoUrl(u.photoKey),
  ...(includeLastSeen ? { lastSeenAt: u.lastSeenAt } : {}),
})

metaRoutes.get('/bootstrap', async (c) => {
  const db = getDb(c.env.DB)
  const [people, cats] = await Promise.all([
    db.select().from(users).orderBy(asc(users.name)).all(),
    db.select().from(categories).orderBy(asc(categories.position), asc(categories.name)).all(),
  ])
  const me = c.get('me')
  const isAdmin = me.role === 'admin'
  const out: Bootstrap = { me, people: people.map((u) => toPerson(u, isAdmin)), categories: cats as Category[] }
  return c.json(out)
})

/** Change my own language, name or password. */
metaRoutes.patch('/me', async (c) => {
  const input = await readBody(c)
  const db = getDb(c.env.DB)
  const me = c.get('me')
  const set: Partial<typeof users.$inferInsert> = {}
  const lang = oneOf(input.lang, ['ar', 'en'] as const)
  if (lang) set.lang = lang
  if (input.name !== undefined) {
    const name = str(input.name, 80)
    if (!name) return fail(c, 'name_required')
    set.name = name
  }
  if (input.newPassword !== undefined) {
    const user = await db.select().from(users).where(eq(users.id, me.id)).get()
    if (!user || !(await verifyPassword(String(input.currentPassword ?? ''), user.passwordHash))) return fail(c, 'invalid_login', 401)
    if (typeof input.newPassword !== 'string' || input.newPassword.length < MIN_PASSWORD) return fail(c, 'password_too_short')
    set.passwordHash = await hashPassword(input.newPassword)
  }
  if (Object.keys(set).length) await db.update(users).set(set).where(eq(users.id, me.id))
  const user = await db.select().from(users).where(eq(users.id, me.id)).get()
  return c.json({ me: toMe(user!) })
})

/** Admin adds a team member with a starting password they hand over. */
metaRoutes.post('/people', requireAdmin, async (c) => {
  const input = await readBody(c)
  const name = str(input.name, 80)
  const email = str(input.email, 200).toLowerCase()
  const password = typeof input.password === 'string' ? input.password : ''
  if (!name) return fail(c, 'name_required')
  if (!email.includes('@')) return fail(c, 'bad_request')
  if (password.length < MIN_PASSWORD) return fail(c, 'password_too_short')
  const db = getDb(c.env.DB)
  if (await db.select({ id: users.id }).from(users).where(eq(users.email, email)).get()) return fail(c, 'email_taken', 409)
  const color = /^#[0-9a-f]{6}$/i.test(String(input.color)) ? String(input.color) : '#ff7a1a'
  const [row] = await db
    .insert(users)
    .values({
      id: newId(),
      name,
      email,
      color,
      role: oneOf(input.role, ['admin', 'member'] as const) ?? 'member',
      lang: oneOf(input.lang, ['ar', 'en'] as const) ?? c.get('me').lang,
      passwordHash: await hashPassword(password),
    })
    .returning()
  return c.json({ person: toPerson(row, true) }, 201)
})

/** Admin changes someone's role, or turns their account off (signs them out). */
metaRoutes.patch('/people/:id', requireAdmin, async (c) => {
  const id = c.req.param('id')
  const input = await readBody(c)
  const db = getDb(c.env.DB)
  const user = await db.select().from(users).where(eq(users.id, id)).get()
  if (!user) return fail(c, 'not_found', 404)
  const set: Partial<typeof users.$inferInsert> = {}
  const role = oneOf(input.role, ['admin', 'member'] as const)
  if (role && id !== c.get('me').id) set.role = role
  if (typeof input.active === 'boolean' && id !== c.get('me').id) set.active = input.active
  if (Object.keys(set).length) await db.update(users).set(set).where(eq(users.id, id))
  if (set.active === false) {
    await db.delete(sessions).where(eq(sessions.userId, id))
    await db.delete(pushSubscriptions).where(eq(pushSubscriptions.userId, id))
  }
  const row = await db.select().from(users).where(eq(users.id, id)).get()
  return c.json({ person: toPerson(row!, true) })
})

metaRoutes.post('/categories', async (c) => {
  const input = await readBody(c)
  const name = str(input.name, 60)
  if (!name) return fail(c, 'name_required')
  const db = getDb(c.env.DB)
  const count = (await db.select({ id: categories.id }).from(categories).all()).length
  const [row] = await db
    .insert(categories)
    .values({ id: newId(), name, tone: oneOf(input.tone, TONES) ?? 'grey', position: count })
    .returning()
  return c.json({ category: row }, 201)
})

/** Admin renames, recolours or turns a category off. */
metaRoutes.patch('/categories/:id', requireAdmin, async (c) => {
  const id = c.req.param('id')
  const input = await readBody(c)
  const db = getDb(c.env.DB)
  const cat = await db.select().from(categories).where(eq(categories.id, id)).get()
  if (!cat) return fail(c, 'not_found', 404)
  const set: Partial<typeof categories.$inferInsert> = {}
  if (input.name !== undefined) {
    const name = str(input.name, 60)
    if (!name) return fail(c, 'name_required')
    set.name = name
  }
  const tone = oneOf(input.tone, TONES)
  if (tone) set.tone = tone
  if (typeof input.active === 'boolean') {
    if (!input.active) {
      const others = await db.select({ id: categories.id }).from(categories).where(and(ne(categories.id, id), eq(categories.active, true))).all()
      if (!others.length) return fail(c, 'last_category')
    }
    set.active = input.active
  }
  if (Object.keys(set).length) await db.update(categories).set(set).where(eq(categories.id, id))
  return c.json({ category: await db.select().from(categories).where(eq(categories.id, id)).get() })
})

/** Admin deletes a category; any tasks using it move to another active category. */
metaRoutes.delete('/categories/:id', requireAdmin, async (c) => {
  const id = c.req.param('id')
  const db = getDb(c.env.DB)
  const cat = await db.select().from(categories).where(eq(categories.id, id)).get()
  if (!cat) return fail(c, 'not_found', 404)
  const others = await db
    .select({ id: categories.id })
    .from(categories)
    .where(and(ne(categories.id, id), eq(categories.active, true)))
    .orderBy(asc(categories.position), asc(categories.name))
    .all()
  if (!others.length) return fail(c, 'last_category')
  const fallbackId = others[0].id
  await db.update(projects).set({ categoryId: null }).where(eq(projects.categoryId, id))
  const using = await db.select({ id: tasks.id }).from(tasks).where(eq(tasks.categoryId, id)).all()
  if (using.length) await db.update(tasks).set({ categoryId: fallbackId }).where(eq(tasks.categoryId, id))
  await db.delete(categories).where(eq(categories.id, id))
  return c.json({ deleted: id, reassignedTo: using.length ? fallbackId : null, movedCount: using.length })
})
