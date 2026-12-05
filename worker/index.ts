import { Hono } from 'hono'
import { authRoutes, requireSession, sameOriginWrites, type AppEnv } from './auth'
import { fail } from './http'
import { billingRoutes } from './routes/billing'
import { fileRoutes } from './routes/files'
import { metaRoutes } from './routes/meta'
import { pushRoutes } from './routes/push'
import { workRoutes } from './routes/work'

export const app = new Hono<AppEnv>().basePath('/api')

app.use('*', async (c, next) => {
  await next()
  if (!c.res.headers.has('cache-control')) c.header('cache-control', 'no-store')
  if (!c.res.headers.has('x-content-type-options')) c.header('x-content-type-options', 'nosniff')
})
app.use('*', sameOriginWrites)

// Open routes. Everything registered after the guard needs a session,
// including unknown paths (they answer 401, not 404).
app.get('/health', (c) => c.json({ ok: true }))
app.route('/auth', authRoutes)

app.use('*', requireSession)
app.route('/', metaRoutes)
app.route('/', workRoutes)
app.route('/', fileRoutes)
app.route('/', pushRoutes)
app.route('/', billingRoutes)
app.notFound((c) => fail(c, 'not_found', 404))
app.onError((err, c) => {
  console.error(err)
  return c.json({ error: 'server_error' }, 500)
})

export default app
