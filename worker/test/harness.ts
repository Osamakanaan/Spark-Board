import fs from 'node:fs'
import path from 'node:path'
import { getPlatformProxy } from 'wrangler'
import { categories, users } from '../../db/schema'
import { getDb } from '../db'
import type { Bindings } from '../env'
import { app } from '../index'
import { hashPassword } from '../password'

/** A real local D1 (in memory) with every migration applied: the same SQL production runs. */
export async function createTestEnv() {
  const proxy = await getPlatformProxy<Bindings>({ persist: false })
  const dir = path.resolve('db/migrations')
  for (const file of fs.readdirSync(dir).filter((f) => f.endsWith('.sql')).sort()) {
    for (const statement of fs.readFileSync(path.join(dir, file), 'utf8').split('--> statement-breakpoint')) {
      if (statement.trim()) await proxy.env.DB.prepare(statement).run()
    }
  }
  return proxy
}

export const PASSWORD = 'correct horse battery'

export async function seed(env: Bindings) {
  const db = getDb(env.DB)
  const hash = await hashPassword(PASSWORD)
  await db.insert(users).values([
    { id: 'u-admin', email: 'admin@spark.test', name: 'Admin', passwordHash: hash, role: 'admin' },
    { id: 'u-member', email: 'member@spark.test', name: 'Member', passwordHash: hash },
    { id: 'u-off', email: 'off@spark.test', name: 'Off', passwordHash: hash, active: false },
  ])
  await db.insert(categories).values([
    { id: 'c-dev', name: 'Development', tone: 'blue', position: 0 },
    { id: 'c-social', name: 'Social Media', tone: 'pink', position: 1 },
  ])
}

type Options = {
  method?: string
  body?: unknown
  formData?: FormData
  headers?: Record<string, string>
  cookie?: string
  origin?: string
}

export async function call(env: Bindings, url: string, o: Options = {}) {
  const headers: Record<string, string> = { host: 'spark.test', ...o.headers }
  if (!o.formData && !headers['content-type']) headers['content-type'] = 'application/json'
  if (o.cookie) headers.cookie = o.cookie
  if (o.origin) headers.origin = o.origin
  const body = o.formData ?? (o.body !== undefined ? JSON.stringify(o.body) : undefined)
  const res = await app.request(
    `http://spark.test${url}`,
    { method: o.method ?? (body ? 'POST' : 'GET'), headers, body },
    env,
  )
  const buf = await res.arrayBuffer()
  const text = new TextDecoder().decode(buf)
  let json: any = null
  try {
    json = JSON.parse(text)
  } catch {}
  return {
    status: res.status,
    json,
    text,
    bytes: new Uint8Array(buf),
    headers: res.headers,
    setCookie: res.headers.get('set-cookie'),
  }
}

export async function login(env: Bindings, email: string, password = PASSWORD) {
  const res = await call(env, '/api/auth/login', { body: { email, password } })
  if (res.status !== 200) throw new Error(`login failed: ${res.status}`)
  return res.setCookie!.split(';')[0]
}

/** A calendar day n days from now, in the test machine's local time. */
export function day(n: number) {
  const d = new Date()
  d.setDate(d.getDate() + n)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
