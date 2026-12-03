import { eq, inArray } from 'drizzle-orm'
import { pushSubscriptions, users } from '../db/schema'
import type { Lang } from '../shared/types'
import type { Db } from './db'
import type { Bindings } from './env'

export type PushPayload = {
  title: string
  body: string
  url: string
  tag?: string
}

const enc = new TextEncoder()

function b64uToBytes(s: string): Uint8Array {
  const pad = '='.repeat((4 - (s.length % 4)) % 4)
  const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/') + pad)
  const out = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
  return out
}

function bytesToB64u(b: Uint8Array): string {
  let bin = ''
  for (let i = 0; i < b.length; i++) bin += String.fromCharCode(b[i])
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function concat(...parts: Uint8Array[]): Uint8Array {
  const len = parts.reduce((n, p) => n + p.length, 0)
  const out = new Uint8Array(len)
  let off = 0
  for (const p of parts) {
    out.set(p, off)
    off += p.length
  }
  return out
}

async function hmacSha256(key: Uint8Array, data: Uint8Array): Promise<Uint8Array> {
  const k = await crypto.subtle.importKey('raw', key, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  return new Uint8Array(await crypto.subtle.sign('HMAC', k, data))
}

async function hkdf(salt: Uint8Array, ikm: Uint8Array, info: Uint8Array, len: number): Promise<Uint8Array> {
  const prk = await hmacSha256(salt, ikm)
  const t1 = await hmacSha256(prk, concat(info, new Uint8Array([1])))
  return t1.slice(0, len)
}

async function vapidHeader(endpoint: string, publicKey: string, privateKey: string, subject: string): Promise<string> {
  const pubBytes = b64uToBytes(publicKey)
  if (pubBytes.length !== 65 || pubBytes[0] !== 4) throw new Error('Invalid VAPID public key')
  const x = bytesToB64u(pubBytes.slice(1, 33))
  const y = bytesToB64u(pubBytes.slice(33, 65))
  const key = await crypto.subtle.importKey(
    'jwk',
    { kty: 'EC', crv: 'P-256', x, y, d: privateKey },
    { name: 'ECDSA', namedCurve: 'P-256' },
    false,
    ['sign'],
  )
  const aud = new URL(endpoint).origin
  const exp = Math.floor(Date.now() / 1000) + 12 * 3600
  const header = bytesToB64u(enc.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })))
  const body = bytesToB64u(enc.encode(JSON.stringify({ aud, exp, sub: subject })))
  const sig = new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, enc.encode(`${header}.${body}`)))
  return `vapid t=${header}.${body}.${bytesToB64u(sig)}, k=${publicKey}`
}

async function encryptPayload(payload: PushPayload, p256dh: string, auth: string): Promise<Uint8Array> {
  const uaPublic = b64uToBytes(p256dh)
  const authSecret = b64uToBytes(auth)
  const salt = crypto.getRandomValues(new Uint8Array(16))

  const asKeys = (await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits'])) as CryptoKeyPair
  const asPublic = new Uint8Array((await crypto.subtle.exportKey('raw', asKeys.publicKey)) as ArrayBuffer)
  const uaKey = await crypto.subtle.importKey('raw', uaPublic, { name: 'ECDH', namedCurve: 'P-256' }, false, [])
  const ecdhSecret = new Uint8Array(
    await crypto.subtle.deriveBits({ name: 'ECDH', public: uaKey } as SubtleCryptoDeriveKeyAlgorithm, asKeys.privateKey, 256),
  )

  const keyInfo = concat(enc.encode('WebPush: info\0'), uaPublic, asPublic)
  const ikm = await hkdf(authSecret, ecdhSecret, keyInfo, 32)
  const cek = await hkdf(salt, ikm, enc.encode('Content-Encoding: aes128gcm\0'), 16)
  const nonce = await hkdf(salt, ikm, enc.encode('Content-Encoding: nonce\0'), 12)

  const aesKey = await crypto.subtle.importKey('raw', cek, { name: 'AES-GCM' }, false, ['encrypt'])
  const plaintext = concat(enc.encode(JSON.stringify(payload)), new Uint8Array([2]))
  const ciphertext = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, aesKey, plaintext))

  const rs = new Uint8Array(4)
  new DataView(rs.buffer).setUint32(0, 4096, false)
  return concat(salt, rs, new Uint8Array([asPublic.length]), asPublic, ciphertext)
}

async function sendOne(
  sub: { id: string; endpoint: string; p256dh: string; auth: string },
  payload: PushPayload,
  env: Bindings,
  db: Db,
): Promise<boolean> {
  if (!env.VAPID_PUBLIC_KEY || !env.VAPID_PRIVATE_KEY) return false
  try {
    const body = await encryptPayload(payload, sub.p256dh, sub.auth)
    const authz = await vapidHeader(
      sub.endpoint,
      env.VAPID_PUBLIC_KEY,
      env.VAPID_PRIVATE_KEY,
      env.VAPID_SUBJECT || 'mailto:admin@thesparklight.com',
    )
    const res = await fetch(sub.endpoint, {
      method: 'POST',
      headers: {
        authorization: authz,
        'content-encoding': 'aes128gcm',
        'content-type': 'application/octet-stream',
        ttl: '86400',
        urgency: 'normal',
      },
      body,
    })
    if (res.status === 404 || res.status === 410) {
      await db.delete(pushSubscriptions).where(eq(pushSubscriptions.id, sub.id))
      return false
    }
    return res.ok
  } catch (err) {
    console.error('push failed', err)
    return false
  }
}

/**
 * Send a localized push notification to one or more users.
 * Skips inactive users and (by default) the user who triggered the action.
 */
export async function notifyUsers(
  db: Db,
  env: Bindings,
  userIds: string[],
  build: (lang: Lang) => PushPayload,
  excludeUserId?: string,
): Promise<number> {
  if (!env.VAPID_PUBLIC_KEY || !env.VAPID_PRIVATE_KEY) return 0
  const targets = [...new Set(userIds.filter((id) => id && id !== excludeUserId))]
  if (!targets.length) return 0

  const [people, subs] = await Promise.all([
    db.select({ id: users.id, lang: users.lang, active: users.active }).from(users).where(inArray(users.id, targets)).all(),
    db.select().from(pushSubscriptions).where(inArray(pushSubscriptions.userId, targets)).all(),
  ])
  if (!subs.length) return 0

  const langByUser = new Map<string, Lang>()
  for (const p of people) if (p.active) langByUser.set(p.id, p.lang)

  const jobs: Promise<boolean>[] = []
  for (const sub of subs) {
    const lang = langByUser.get(sub.userId)
    if (!lang) continue
    jobs.push(sendOne(sub, build(lang), env, db))
  }
  const results = await Promise.all(jobs)
  return results.filter(Boolean).length
}

/** Run push work in the background via waitUntil when available (Cloudflare Workers). */
export function fireAndForget(c: { executionCtx?: { waitUntil: (p: Promise<unknown>) => void } }, work: Promise<unknown>) {
  try {
    c.executionCtx?.waitUntil(work)
  } catch {
    work.catch(() => {})
  }
}
