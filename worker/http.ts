import type { Context } from 'hono'
import type { ApiErrorCode } from '../shared/types'

export const fail = (c: Context, code: ApiErrorCode, status: 400 | 401 | 403 | 404 | 409 | 413 | 423 = 400) =>
  c.json({ error: code }, status)

export async function readBody(c: Context): Promise<Record<string, unknown>> {
  try {
    const value = await c.req.json()
    return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {}
  } catch {
    return {}
  }
}

export const str = (v: unknown, max = 2000) => (typeof v === 'string' ? v.trim().slice(0, max) : '')

export const oneOf = <T extends string>(v: unknown, list: readonly T[]): T | undefined =>
  typeof v === 'string' && (list as readonly string[]).includes(v) ? (v as T) : undefined
