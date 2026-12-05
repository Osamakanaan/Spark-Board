/** Calendar days as 'YYYY-MM-DD' strings. Compared as strings, which sorts correctly. */

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/

export function isDay(value: unknown): value is string {
  if (typeof value !== 'string' || !DAY_RE.test(value)) return false
  const [y, m, d] = value.split('-').map(Number)
  const date = new Date(Date.UTC(y, m - 1, d))
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d
}

export function toDay(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

export function fromDay(day: string): Date {
  const [y, m, d] = day.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function addDays(day: string, n: number): string {
  const date = fromDay(day)
  date.setDate(date.getDate() + n)
  return toDay(date)
}

/** Whole days from a to b (b - a). */
export function daysBetween(a: string, b: string): number {
  return Math.round((Date.UTC(...ymd(b)) - Date.UTC(...ymd(a))) / 86_400_000)
}

function ymd(day: string): [number, number, number] {
  const [y, m, d] = day.split('-').map(Number)
  return [y, m - 1, d]
}

/**
 * The server's idea of "today", with a day of slack either side so a person in
 * any time zone can still pick their own today. Used only to reject deadlines
 * that are clearly in the past.
 */
export function earliestAllowedDay(nowMs: number): string {
  const d = new Date(nowMs - 86_400_000)
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`
}

export type DueState = { kind: 'done' | 'late' | 'today' | 'soon' | 'later'; days: number }

export function dueState(due: string, done: boolean, today: string): DueState {
  if (done) return { kind: 'done', days: 0 }
  const n = daysBetween(today, due)
  if (n < 0) return { kind: 'late', days: -n }
  if (n === 0) return { kind: 'today', days: 0 }
  if (n <= 7) return { kind: 'soon', days: n }
  return { kind: 'later', days: n }
}

/** Same day n months later; a day past the month's end lands on its last day (31 Jan + 1 month = 28/29 Feb). */
export function addMonths(day: string, n: number): string {
  const [y, m, d] = ymd(day)
  const last = new Date(Date.UTC(y, m + n + 1, 0)).getUTCDate()
  const date = new Date(Date.UTC(y, m + n, Math.min(d, last)))
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}-${String(date.getUTCDate()).padStart(2, '0')}`
}

/** The renewal after this one. */
export const nextRenewal = (day: string, cycle: 'monthly' | 'yearly') => addMonths(day, cycle === 'yearly' ? 12 : 1)
