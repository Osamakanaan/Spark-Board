import { ArrowClockwise, CalendarBlank, Check, WarningCircle } from '@phosphor-icons/react'
import { dueState } from '../../shared/dates'
import type { Priority, ProjectStatus, TaskStatus, Tone } from '../../shared/types'
import type { Dict } from '../i18n'
import { useEffect, useRef, useState } from 'react'
import { fmtFull, fmtShort } from '../lib/format'
import { useStore } from '../store'

/** [background, ink, solid] per tone. */
export const TONE: Record<Tone, [string, string, string]> = {
  blue: ['var(--t-blue)', 'var(--t-blue-i)', '#4f7df0'],
  pink: ['var(--t-pink)', 'var(--t-pink-i)', '#e2508f'],
  green: ['var(--t-green)', 'var(--t-green-i)', '#22b07a'],
  orange: ['var(--t-orange)', 'var(--t-orange-i)', '#ff8a2a'],
  violet: ['var(--t-violet)', 'var(--t-violet-i)', '#8a63f0'],
  teal: ['var(--t-teal)', 'var(--t-teal-i)', '#1fa7b8'],
  yellow: ['var(--t-yellow)', 'var(--t-yellow-i)', '#e8b400'],
  grey: ['var(--t-grey)', 'var(--t-grey-i)', '#8a8a93'],
}

export const STATUSES: { id: TaskStatus; key: 'todo' | 'doingC' | 'review' | 'done'; color: string }[] = [
  { id: 'todo', key: 'todo', color: 'var(--muted)' },
  { id: 'doing', key: 'doingC', color: '#4f7df0' },
  { id: 'review', key: 'review', color: 'var(--soon)' },
  { id: 'done', key: 'done', color: 'var(--ok)' },
]
export const statusName = (t: Dict, s: TaskStatus) => t[STATUSES.find((x) => x.id === s)!.key]

export const PROJECT_STATUS: { id: ProjectStatus; key: 'pActive' | 'pComing' | 'pHold' | 'pPostponed' | 'pDone'; color: string }[] = [
  { id: 'active', key: 'pActive', color: '#4f7df0' },
  { id: 'coming', key: 'pComing', color: '#8a63f0' },
  { id: 'on_hold', key: 'pHold', color: 'var(--muted)' },
  { id: 'postponed', key: 'pPostponed', color: 'var(--soon)' },
  { id: 'done', key: 'pDone', color: 'var(--ok)' },
]

export const priorityOptions = (t: Dict) =>
  [
    { v: 'high', label: t.high, sw: 'var(--late)' },
    { v: 'normal', label: t.normal, sw: 'var(--muted)' },
    { v: 'low', label: t.low, sw: 'var(--line-2)' },
  ] as { v: Priority; label: string; sw: string }[]

export const PRIO_RANK: Record<Priority, number> = { high: 3, normal: 2, low: 1 }

export function Spark() {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true">
      <g fill="currentColor">
        {Array.from({ length: 12 }, (_, i) => (
          <rect key={i} x="14.6" y="1.5" width="2.8" height="9" rx="1.4" transform={`rotate(${i * 30} 16 16)`} />
        ))}
      </g>
    </svg>
  )
}

export function Avatar({ id, ring }: { id: string; ring?: string }) {
  const { person } = useStore()
  const p = person(id)
  if (!p) return null
  if (p.photoUrl) {
    return (
      <span className="av av-img" style={ring ? { boxShadow: `0 0 0 2.5px ${ring}` } : undefined} title={p.name}>
        <img src={p.photoUrl} alt={p.name} />
      </span>
    )
  }
  return (
    <span className="av" style={{ background: p.color, ...(ring ? { boxShadow: `0 0 0 2.5px ${ring}` } : {}) }} title={p.name}>
      {p.name.slice(0, 1)}
    </span>
  )
}

export function Avatars({ ids, ring }: { ids: string[]; ring?: string }) {
  const unique = [...new Set(ids)]
  return (
    <span className="avs">
      {unique.slice(0, 4).map((id) => (
        <Avatar key={id} id={id} ring={ring} />
      ))}
    </span>
  )
}

export function Tag({ categoryId }: { categoryId: string }) {
  const { category } = useStore()
  const c = category(categoryId)
  if (!c) return null
  const [bg, fg] = TONE[c.tone]
  return (
    <span className="tag" style={{ background: bg, color: fg }}>
      {c.name}
    </span>
  )
}

export function PrioTag({ priority }: { priority: Priority }) {
  const { t } = useStore()
  if (priority !== 'high') return null
  return (
    <span className="tag" style={{ background: 'var(--late-soft)', color: 'var(--late-ink)' }}>
      {t.high}
    </span>
  )
}

export function DateChip({ due, done }: { due: string; done: boolean }) {
  const { t, lang, today } = useStore()
  const s = dueState(due, done, today)
  const extra = s.kind === 'late' ? t.dLate(s.days) : s.kind === 'today' ? t.dToday : s.kind === 'soon' && s.days === 1 ? t.dTom : ''
  const Ico = s.kind === 'late' ? WarningCircle : s.kind === 'done' ? Check : CalendarBlank
  return (
    <span className={`date ${s.kind} tnum`} title={fmtFull(lang, due)}>
      <Ico className="icon" weight={s.kind === 'late' ? 'fill' : 'regular'} />
      {fmtShort(lang, due)}
      {extra && <span className="sub">· {extra}</span>}
    </span>
  )
}

export function Moved({ n }: { n: number }) {
  const { t } = useStore()
  if (!n) return null
  return (
    <span className="moved tnum" title={t.moved(n)}>
      <ArrowClockwise className="icon" weight="bold" />
      {n}
    </span>
  )
}

export function StatusChip({ status }: { status: ProjectStatus }) {
  const { t } = useStore()
  const s = PROJECT_STATUS.find((x) => x.id === status)!
  return (
    <span className="stchip">
      <i style={{ background: s.color }} />
      {t[s.key]}
    </span>
  )
}

/** Big deadline wording for the drawer and project page. */
export function bigDue(t: Dict, due: string, done: boolean, today: string) {
  const s = dueState(due, done, today)
  const text = s.kind === 'done' ? t.bDone : s.kind === 'late' ? t.bLate(s.days) : s.kind === 'today' ? t.bToday : s.days === 1 ? t.bTom : t.bIn(s.days)
  return { kind: s.kind, text }
}

/** Numbers count up once when the view opens. */
export function CountUp({ to, fmt }: { to: number; fmt?: (n: number) => string }) {
  const [n, setN] = useState(to)
  const done = useRef(false)
  useEffect(() => {
    if (done.current || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    done.current = true
    const t0 = performance.now()
    let raf = 0
    const f = (now: number) => {
      const p = Math.min(1, (now - t0) / 900)
      setN(Math.round(to * (1 - Math.pow(1 - p, 3))))
      if (p < 1) raf = requestAnimationFrame(f)
    }
    raf = requestAnimationFrame(f)
    return () => cancelAnimationFrame(raf)
  }, [to])
  useEffect(() => {
    if (done.current) setN(to)
  }, [to])
  return <>{fmt ? fmt(n) : n}</>
}
