import { fromDay } from '../../shared/dates'
import type { Lang } from '../../shared/types'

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
export const fmtWeekday = (lang: Lang, d: string | Date) =>
  (typeof d === 'string' ? fromDay(d) : d).toLocaleDateString(loc(lang), { weekday: 'short' })

export function fmtSize(bytes: number): string {
  return bytes < 1024 ? `${bytes} B` : bytes < 1024 * 1024 ? `${Math.round(bytes / 1024)} KB` : `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}
