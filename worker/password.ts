/**
 * PBKDF2-SHA256 via Web Crypto (same in the Worker and in Node scripts).
 * Stored as `pbkdf2$<iterations>$<salt>$<hash>`, base64url.
 * 100,000 iterations is the most the Workers runtime allows.
 */
const ITERATIONS = 100_000
const encoder = new TextEncoder()

export function toBase64Url(bytes: Uint8Array): string {
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function fromBase64Url(text: string): Uint8Array {
  const binary = atob(text.replace(/-/g, '+').replace(/_/g, '/'))
  return Uint8Array.from(binary, (c) => c.charCodeAt(0))
}

async function derive(password: string, salt: Uint8Array, iterations: number): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits'])
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: salt as BufferSource, iterations },
    key,
    256,
  )
  return new Uint8Array(bits)
}

export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16))
  const hash = await derive(password, salt, ITERATIONS)
  return ['pbkdf2', ITERATIONS, toBase64Url(salt), toBase64Url(hash)].join('$')
}

/** Constant-time comparison, so timing reveals nothing. */
export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [scheme, iterations, salt, expected] = stored.split('$')
  if (scheme !== 'pbkdf2' || !iterations || !salt || !expected) return false
  const actual = await derive(password, fromBase64Url(salt), Number(iterations))
  const target = fromBase64Url(expected)
  if (actual.length !== target.length) return false
  let diff = 0
  for (let i = 0; i < actual.length; i++) diff |= actual[i] ^ target[i]
  return diff === 0
}

/** Verified against when no account matches, so a wrong email takes as long as a wrong password. */
export const DUMMY_HASH = ['pbkdf2', '100000', 'A'.repeat(22), 'A'.repeat(43)].join('$')
export const MIN_PASSWORD = 10

export const newToken = () => toBase64Url(crypto.getRandomValues(new Uint8Array(32)))

export async function tokenId(token: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', encoder.encode(token))
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('')
}
