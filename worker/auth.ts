import { and, eq, gt } from 'drizzle-orm'
import { Hono, type MiddlewareHandler } from 'hono'
import { deleteCookie, getCookie, setCookie } from 'hono/cookie'
import { sessions, users } from '../db/schema'
import type { Me } from '../shared/types'
import { getDb } from './db'
import type { Bindings } from './env'
import { fail, readBody, str } from './http'
import { DUMMY_HASH, newToken, tokenId, verifyPassword } from './password'

export type AppEnv = { Bindings: Bindings; Variables: { me: Me } }

export const COOKIE = 'sb_session'
const SESSION_MS = 30 * 86_400_000
const MAX_FAILS = 5
const LOCK_MS = 15 * 60_000
const LAST_SEEN_THROTTLE_MS = 60_000

export const photoUrl = (key: string | null) => (key ? `/api/files/${key}` : null)

export const toMe = (u: typeof users.$inferSelect): Me => ({
  id: u.id,
  email: u.email,
  name: u.name,
  role: u.role,
  color: u.color,
  lang: u.lang,
  photoUrl: photoUrl(u.photoKey),
})

/** Writes must come from this site: blocks cross-site form posts and fetches. */
export const sameOriginWrites: MiddlewareHandler<AppEnv> = async (c, next) => {
  if (c.req.method !== 'GET' && c.req.method !== 'HEAD') {
    const origin = c.req.header('origin')
    const host = c.req.header('host')
    if (origin && host && new URL(origin).host !== host) return fail(c, 'cross_site', 403)
  }
  await next()
}

export const requireSession: MiddlewareHandler<AppEnv> = async (c, next) => {
  const token = getCookie(c, COOKIE)
  if (!token) return fail(c, 'unauthorized', 401)
  const db = getDb(c.env.DB)
  const row = await db
    .select({ user: users })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(and(eq(sessions.id, await tokenId(token)), gt(sessions.expiresAt, Date.now()), eq(users.active, true)))
    .get()
  if (!row) return fail(c, 'unauthorized', 401)
  const now = Date.now()
  if (row.user.lastSeenAt === null || now - row.user.lastSeenAt >= LAST_SEEN_THROTTLE_MS) {
    await db.update(users).set({ lastSeenAt: now }).where(eq(users.id, row.user.id))
  }
  c.set('me', toMe(row.user))
  await next()
}

export const requireAdmin: MiddlewareHandler<AppEnv> = async (c, next) => {
  if (c.get('me').role !== 'admin') return fail(c, 'forbidden', 403)
  await next()
}

export const authRoutes = new Hono<AppEnv>()

authRoutes.post('/login', async (c) => {
  const input = await readBody(c)
  const email = str(input.email, 200).toLowerCase()
  const password = typeof input.password === 'string' ? input.password : ''
  const db = getDb(c.env.DB)
  const user = email ? await db.select().from(users).where(eq(users.email, email)).get() : undefined

  if (user?.lockedUntil && user.lockedUntil > Date.now()) return fail(c, 'locked', 423)
  const ok = await verifyPassword(password, user?.passwordHash ?? DUMMY_HASH)
  if (!user || !user.active || !ok) {
    if (user) {
      const fails = user.failedLogins + 1
      await db
        .update(users)
        .set({ failedLogins: fails >= MAX_FAILS ? 0 : fails, lockedUntil: fails >= MAX_FAILS ? Date.now() + LOCK_MS : null })
        .where(eq(users.id, user.id))
    }
    return fail(c, 'invalid_login', 401)
  }

  await db.update(users).set({ failedLogins: 0, lockedUntil: null, lastSeenAt: Date.now() }).where(eq(users.id, user.id))
  const token = newToken()
  await db.insert(sessions).values({ id: await tokenId(token), userId: user.id, expiresAt: Date.now() + SESSION_MS })
  setCookie(c, COOKIE, token, {
    httpOnly: true,
    secure: new URL(c.req.url).protocol === 'https:',
    sameSite: 'Lax',
    path: '/',
    maxAge: SESSION_MS / 1000,
  })
  return c.json({ me: toMe(user) })
})

authRoutes.post('/logout', async (c) => {
  const token = getCookie(c, COOKIE)
  if (token) await getDb(c.env.DB).delete(sessions).where(eq(sessions.id, await tokenId(token)))
  deleteCookie(c, COOKIE, { path: '/' })
  return c.json({ ok: true })
})
