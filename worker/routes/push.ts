import { and, eq } from 'drizzle-orm'
import { Hono } from 'hono'
import { pushSubscriptions } from '../../db/schema'
import type { AppEnv } from '../auth'
import { getDb, newId } from '../db'
import { fail, readBody, str } from '../http'
import { notifyUsers } from '../push'

export const pushRoutes = new Hono<AppEnv>()

pushRoutes.get('/push/key', (c) => {
  return c.json({ publicKey: c.env.VAPID_PUBLIC_KEY ?? null })
})

pushRoutes.post('/push/subscribe', async (c) => {
  const input = await readBody(c)
  const endpoint = str(input.endpoint, 2000)
  const keys = input.keys as Record<string, unknown> | undefined
  const p256dh = str(keys?.p256dh, 300)
  const auth = str(keys?.auth, 300)
  if (!endpoint.startsWith('https://') || !p256dh || !auth) return fail(c, 'bad_request')

  const db = getDb(c.env.DB)
  const userId = c.get('me').id
  const existing = await db.select({ id: pushSubscriptions.id }).from(pushSubscriptions).where(eq(pushSubscriptions.endpoint, endpoint)).get()
  if (existing) {
    await db.update(pushSubscriptions).set({ userId, p256dh, auth }).where(eq(pushSubscriptions.id, existing.id))
  } else {
    await db.insert(pushSubscriptions).values({ id: newId(), userId, endpoint, p256dh, auth })
  }
  return c.json({ ok: true })
})

pushRoutes.delete('/push/subscribe', async (c) => {
  const input = await readBody(c)
  const endpoint = str(input.endpoint, 2000)
  if (!endpoint) return fail(c, 'bad_request')
  const db = getDb(c.env.DB)
  await db
    .delete(pushSubscriptions)
    .where(and(eq(pushSubscriptions.endpoint, endpoint), eq(pushSubscriptions.userId, c.get('me').id)))
  return c.json({ ok: true })
})

pushRoutes.post('/push/test', async (c) => {
  const db = getDb(c.env.DB)
  const me = c.get('me')
  const sent = await notifyUsers(db, c.env, [me.id], (lang) =>
    lang === 'ar'
      ? { title: 'سبارك بورد', body: 'الإشعارات تعمل بنجاح!', url: '/', tag: 'sb-test' }
      : { title: 'Spark Board', body: 'Notifications are working!', url: '/', tag: 'sb-test' },
  )
  return c.json({ ok: true, sent })
})
