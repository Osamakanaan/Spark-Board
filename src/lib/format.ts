import { fromDay } from '../../shared/dates'
import type { Lang } from '../../shared/types'
import type { Dict } from '../i18n'

/** Western digits in both languages. */
const loc = (lang: Lang) => (lang === 'ar' ? 'ar-u-nu-latn' : 'en-GB')

const asDate = (d: string | number | Date) => (typeof d === 'string' ? fromDay(d) : new Date(d))

export const fmtShort = (lang: Lang, d: string | number | Date) => asDate(d).toLocaleDateString(loc(lang), { day: 'numeric', month: 'short' })
export const fmtMid = (lang: Lang, d: string | number | Date) =>
  asDate(d).toLocaleDateString(loc(lang), { day: 'numeric', month: 'short', year: 'numeric' })
export const fmtFull = (lang: Lang, d: string | number | Date) =>
  asDate(d).toLocaleDateString(loc(lang), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
export const fmtPick = (lang: Lang, d: string) =>
  fromDay(d).toLocaleDateString(loc(lang), { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })
export const fmtMonth = (lang: Lang, d: Date) => d.toLocaleDateString(loc(lang), { month: 'long', year: 'numeric' })
/** Weeks start on Saturday in Arabic and on Monday in English. */
export const weekStart = (lang: Lang) => (lang === 'ar' ? 6 : 1)
/** Seven weekday names, Sunday first, turned so they begin where the week does. */
export const weekOf = (lang: Lang, names: string[]) => names.map((_, i) => names[(i + weekStart(lang)) % 7])
/** The weekday on its own, in full. */
export const fmtDay = (lang: Lang, d: string | Date) => (typeof d === 'string' ? fromDay(d) : d).toLocaleDateString(loc(lang), { weekday: 'long' })
/** Weekday, day and month, without the year. */
export const fmtLong = (lang: Lang, d: string | Date) =>
  (typeof d === 'string' ? fromDay(d) : d).toLocaleDateString(loc(lang), { weekday: 'long', day: 'numeric', month: 'long' })
export const fmtMonthName = (lang: Lang, d: string | Date) => (typeof d === 'string' ? fromDay(d) : d).toLocaleDateString(loc(lang), { month: 'long' })
export const fmtWeekday = (lang: Lang, d: string | Date) =>
  (typeof d === 'string' ? fromDay(d) : d).toLocaleDateString(loc(lang), { weekday: 'short' })

export function fmtSize(bytes: number): string {
  return bytes < 1024 ? `${bytes} B` : bytes < 1024 * 1024 ? `${Math.round(bytes / 1024)} KB` : `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export const fmtDateTime = (lang: Lang, d: number) =>
  new Date(d).toLocaleString(loc(lang), { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })

const ONLINE_MS = 5 * 60_000

export const isRecentlySeen = (ts: number | null | undefined, now = Date.now()) => ts != null && now - ts < ONLINE_MS

export function fmtLastSeen(lang: Lang, t: Dict, ts: number | null | undefined, now = Date.now()): string {
  if (ts == null) return t.seenNever
  const diff = Math.max(0, now - ts)
  if (diff < ONLINE_MS) return t.seenNow
  const min = Math.floor(diff / 60_000)
  if (min < 60) return t.seenMin(min)
  const hr = Math.floor(diff / 3_600_000)
  if (hr < 24) return t.seenHour(hr)
  const days = Math.floor(diff / 86_400_000)
  if (days < 7) return t.seenDay(days)
  const sameYear = new Date(ts).getFullYear() === new Date(now).getFullYear()
  return t.seenDate(sameYear ? fmtShort(lang, ts) : fmtMid(lang, ts))
}

/** Cents as dollars with Western digits: $20, $20.50, $1,240. */
export function fmtMoney(cents: number): string {
  const whole = cents % 100 === 0
  return `$${(cents / 100).toLocaleString('en-US', { minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: 2 })}`
}
