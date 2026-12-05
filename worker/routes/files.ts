import { eq } from 'drizzle-orm'
import { Hono, type Context } from 'hono'
import { ATTACHMENT_KINDS, taskAttachments, tasks, users } from '../../db/schema'
import { photoUrl, type AppEnv } from '../auth'
import { getDb, newId } from '../db'
import { fail, oneOf } from '../http'
import { toPerson } from './meta'
import { toAttachment } from './work'

export const fileRoutes = new Hono<AppEnv>()

const MAX_PHOTO_BYTES = 5 * 1024 * 1024
const MAX_ATTACHMENT_BYTES = 25 * 1024 * 1024
const PHOTO_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif'])
const INLINE_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif'])

function contentDisposition(ct: string, name: string): string {
  if (INLINE_IMAGE_TYPES.has(ct)) return 'inline'
  const ascii = name.replace(/[^\x20-\x7e]/g, '_').replace(/["\\]/g, '_') || 'file'
  const encoded = encodeURIComponent(name).replace(/[!'()*]/g, (ch) => '%' + ch.charCodeAt(0).toString(16).toUpperCase())
  return `attachment; filename="${ascii}"; filename*=UTF-8''${encoded}`
}

function asUploadedFile(value: unknown): File | null {
  if (
    typeof value === 'object' &&
    value !== null &&
    typeof (value as File).arrayBuffer === 'function' &&
    typeof (value as File).size === 'number' &&
    typeof (value as File).type === 'string'
  ) {
    return value as File
  }
  return null
}

async function uploadPhoto(c: Context<AppEnv>) {
  const id = c.req.param('id')
  if (!id) return fail(c, 'bad_request')
  const me = c.get('me')
  if (me.id !== id && me.role !== 'admin') return fail(c, 'forbidden', 403)

  const db = getDb(c.env.DB)
  const user = await db.select().from(users).where(eq(users.id, id)).get()
  if (!user) return fail(c, 'not_found', 404)

  if (Number(c.req.header('content-length')) > MAX_PHOTO_BYTES + 1024 * 1024) {
    return fail(c, 'file_too_large', 413)
  }

  let form: FormData
  try {
    form = await c.req.formData()
  } catch {
    return fail(c, 'bad_request')
  }

  const file = asUploadedFile(form.get('file'))
  if (!file || file.size <= 0) return fail(c, 'bad_request')
  if (!PHOTO_TYPES.has(file.type)) return fail(c, 'invalid_file_type')
  if (file.size > MAX_PHOTO_BYTES) return fail(c, 'file_too_large', 413)

  const buf = await file.arrayBuffer()
  if (buf.byteLength <= 0) return fail(c, 'bad_request')
  if (buf.byteLength > MAX_PHOTO_BYTES) return fail(c, 'file_too_large', 413)

  const key = `photos/${id}/${newId()}`
  await c.env.FILES.put(key, buf, { httpMetadata: { contentType: file.type } })
  const [updated] = await db.update(users).set({ photoKey: key }).where(eq(users.id, id)).returning()
  if (user.photoKey) await c.env.FILES.delete(user.photoKey)

  return c.json({ person: toPerson(updated!, me.role === 'admin'), photoUrl: photoUrl(key) })
}

fileRoutes.put('/users/:id/photo', uploadPhoto)
fileRoutes.post('/users/:id/photo', uploadPhoto)

fileRoutes.delete('/users/:id/photo', async (c) => {
  const id = c.req.param('id')
  const me = c.get('me')
  if (me.id !== id && me.role !== 'admin') return fail(c, 'forbidden', 403)

  const db = getDb(c.env.DB)
  const user = await db.select().from(users).where(eq(users.id, id)).get()
  if (!user) return fail(c, 'not_found', 404)

  if (user.photoKey) {
    await c.env.FILES.delete(user.photoKey)
    const [updated] = await db.update(users).set({ photoKey: null }).where(eq(users.id, id)).returning()
    return c.json({ person: toPerson(updated!, me.role === 'admin'), photoUrl: null })
  }
  return c.json({ person: toPerson(user, me.role === 'admin'), photoUrl: null })
})

fileRoutes.post('/tasks/:id/attachments', async (c) => {
  const taskId = c.req.param('id')
  const db = getDb(c.env.DB)
  if (!(await db.select({ id: tasks.id }).from(tasks).where(eq(tasks.id, taskId)).get())) {
    return fail(c, 'not_found', 404)
  }

  if (Number(c.req.header('content-length')) > MAX_ATTACHMENT_BYTES + 1024 * 1024) {
    return fail(c, 'file_too_large', 413)
  }

  let form: FormData
  try {
    form = await c.req.formData()
  } catch {
    return fail(c, 'bad_request')
  }

  const kind = oneOf(form.get('kind'), ATTACHMENT_KINDS)
  if (!kind) return fail(c, 'bad_request')

  const file = asUploadedFile(form.get('file'))
  if (!file || file.size <= 0) return fail(c, 'bad_request')
  if (file.size > MAX_ATTACHMENT_BYTES) return fail(c, 'file_too_large', 413)

  const buf = await file.arrayBuffer()
  if (buf.byteLength <= 0) return fail(c, 'bad_request')
  if (buf.byteLength > MAX_ATTACHMENT_BYTES) return fail(c, 'file_too_large', 413)

  const name = (file.name || 'file').replace(/[\r\n\0]/g, '').trim().slice(0, 200) || 'file'
  const contentType = file.type || 'application/octet-stream'
  const r2Key = `attachments/${taskId}/${newId()}`

  await c.env.FILES.put(r2Key, buf, { httpMetadata: { contentType }, customMetadata: { name } })
  const [row] = await db
    .insert(taskAttachments)
    .values({
      id: newId(),
      taskId,
      kind,
      name,
      size: buf.byteLength,
      contentType,
      r2Key,
      uploadedBy: c.get('me').id,
    })
    .returning()

  return c.json({ attachment: toAttachment(row) }, 201)
})

fileRoutes.delete('/attachments/:id', async (c) => {
  const id = c.req.param('id')
  const db = getDb(c.env.DB)
  const row = await db.select().from(taskAttachments).where(eq(taskAttachments.id, id)).get()
  if (!row) return fail(c, 'not_found', 404)

  const me = c.get('me')
  if (row.uploadedBy !== me.id && me.role !== 'admin') return fail(c, 'forbidden', 403)

  await c.env.FILES.delete(row.r2Key)
  await db.delete(taskAttachments).where(eq(taskAttachments.id, id))
  return c.json({ ok: true })
})

fileRoutes.get('/files/:key{.+}', async (c) => {
  const key = c.req.param('key')
  if (!key || key.includes('..') || key.startsWith('/') || key.includes('\\') || c.req.path.includes('..')) {
    return fail(c, 'bad_request', 400)
  }

  const obj = await c.env.FILES.get(key)
  if (!obj) return fail(c, 'not_found', 404)

  const ct = obj.httpMetadata?.contentType || 'application/octet-stream'
  const name = obj.customMetadata?.name || key.split('/').pop() || 'file'
  const headers = new Headers({
    'content-type': ct,
    'content-disposition': contentDisposition(ct, name),
    'cache-control': 'private, max-age=31536000, immutable',
    etag: obj.httpEtag,
    'x-content-type-options': 'nosniff',
  })
  const inm = c.req.header('if-none-match')
  if (inm && (inm === obj.httpEtag || inm === `W/${obj.httpEtag}`)) {
    await obj.body.cancel().catch(() => {})
    return new Response(null, { status: 304, headers })
  }
  return new Response(obj.body, { status: 200, headers })
})
