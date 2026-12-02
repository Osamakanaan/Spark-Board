import { drizzle } from 'drizzle-orm/d1'
import * as schema from '../db/schema'

export const getDb = (d1: D1Database) => drizzle(d1, { schema })
export type Db = ReturnType<typeof getDb>

export const newId = () => crypto.randomUUID()

/** D1 allows at most 100 bound values per query; split IN lists. */
export function chunks<T>(items: T[], size = 90): T[][] {
  const out: T[][] = []
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size))
  return out
}
