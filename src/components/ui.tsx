import { ArrowClockwise, CalendarBlank, Check, Flag, WarningCircle } from '@phosphor-icons/react'
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { dueState } from '../../shared/dates'
import type { Priority, ProjectStatus, Task, TaskStatus, Tone } from '../../shared/types'
import type { Dict } from '../i18n'
import { fmtFull, fmtShort } from '../lib/format'
import { reducedMotion } from '../lib/hooks'
import { useStore } from '../store'

/** [soft background, ink on it, solid] per tone. */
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

export const STATUSES: { id: TaskStatus; color: string }[] = [
  { id: 'todo', color: 'var(--faint)' },
  { id: 'doing', color: '#4f7df0' },
  { id: 'review', color: 'var(--soon)' },
  { id: 'done', color: 'var(--ok)' },
]

export const PROJECT_STATUS: { id: ProjectStatus; key: 'pActive' | 'pComing' | 'pHold' | 'pPostponed' | 'pDone'; color: string }[] = [
  { id: 'active', key: 'pActive', color: '#4f7df0' },
  { id: 'coming', key: 'pComing', color: '#8a63f0' },
  { id: 'on_hold', key: 'pHold', color: 'var(--faint)' },
  { id: 'postponed', key: 'pPostponed', color: 'var(--soon)' },
  { id: 'done', key: 'pDone', color: 'var(--ok)' },
]

export const priorityOptions = (t: Dict) =>
  (['high', 'normal', 'low'] as Priority[]).map((v) => ({ v, label: t[v], icon: <Flag className={`icon prio-${v}`} weight={v === 'low' ? 'regular' : 'fill'} /> }))

export const PRIO_RANK: Record<Priority, number> = { high: 3, normal: 2, low: 1 }

export const everyone = (task: Task) => [...new Set([task.assigneeId, ...task.assigneeIds, ...task.memberIds])]

/** Twelve rays: the brand mark. */
export function Spark() {
  return (
    <svg viewBox="0 0 32 32" className="spark" aria-hidden="true">
      <g fill="currentColor">
        {Array.from({ length: 12 }, (_, i) => (
          <rect key={i} x="14.6" y="1.5" width="2.8" height="9" rx="1.4" transform={`rotate(${i * 30} 16 16)`} style={{ '--k': i } as CSSProperties} />
        ))}
      </g>
    </svg>
  )
}

export function Avatar({ id, size, online }: { id: string; size?: number; online?: boolean }) {
  const { person } = useStore()
  const p = person(id)
  if (!p) return null
  return (
    <span className={`av ${p.photoUrl ? 'av-img' : ''}`} style={{ background: p.photoUrl ? undefined : p.color, ...(size ? { '--av': `${size}px` } : {}) } as CSSProperties} title={p.name}>
      {p.photoUrl ? <img src={p.photoUrl} alt={p.name} /> : p.name.slice(0, 1)}
      {online && <i className="on" />}
    </span>
  )
}

export function Avatars({ ids, max = 3, size }: { ids: string[]; max?: number; size?: number }) {
  const list = [...new Set(ids)]
  const extra = list.length - max
  return (
    <span className="avs" style={size ? ({ '--av': `${size}px` } as CSSProperties) : undefined}>
      {(extra > 0 ? list.slice(0, max) : list).map((id) => (
        <Avatar key={id} id={id} />
      ))}
      {extra > 0 && <span className="av av-more tnum">+{extra}</span>}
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

/** The quiet version of a category: its dot, then its name. */
export function CatDot({ id, name }: { id: string; name?: string }) {
  const { category } = useStore()
  const c = category(id)
  if (!c) return null
  return (
    <span className="card-cat" title={c.name}>
      <i style={{ background: TONE[c.tone][2] }} />
      <span dir="auto">{name ?? c.name}</span>
    </span>
  )
}

/** The day, and "3 days late", "today" or "tomorrow" beside it. `short` leaves the day out when the words are enough. */
export function DateChip({ due, done, doneAt, masc, short }: { due: string; done: boolean; doneAt?: number | null; masc?: boolean; short?: boolean }) {
  const { t, lang, today } = useStore()
  const s = dueState(due, done, today)
  const words = s.kind === 'late' ? t.dLate(s.days, masc) : s.kind === 'today' ? t.dToday : s.kind === 'soon' && s.days === 1 ? t.dTom : ''
  const Ico = s.kind === 'late' ? WarningCircle : s.kind === 'done' ? Check : CalendarBlank
  return (
    <span className={`date ${s.kind} ${words ? 'said' : ''} ${short ? 'short' : ''} tnum`} title={fmtFull(lang, due)}>
      <Ico className="icon" weight={s.kind === 'late' ? 'fill' : s.kind === 'done' ? 'bold' : 'regular'} />
      <span className="when">{fmtShort(lang, s.kind === 'done' && doneAt ? doneAt : due)}</span>
      {words && <span className="sub">{words}</span>}
    </span>
  )
}

export function Moved({ n }: { n: number }) {
  const { t } = useStore()
  if (!n) return null
  return (
    <span className="moved tnum" title={t.moved(n)} aria-label={t.moved(n)}>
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

/** Progress in pieces, one per task while they fit: done, then late, then what is left. */
export function Segs({ done, late = 0, total, max = 12 }: { done: number; late?: number; total: number; max?: number }) {
  const n = Math.min(max, Math.max(1, total))
  const part = (x: number) => (total ? (x ? Math.max(1, Math.round((x / total) * n)) : 0) : 0)
  const on = done >= total && total > 0 ? n : Math.min(part(done), n - 1)
  const red = Math.min(part(late), n - on)
  return (
    <span className="segs" aria-hidden="true">
      {Array.from({ length: n }, (_, k) => (
        <i key={k} className={k < on ? 'on' : k < on + red ? 'late' : ''} style={{ '--i': k } as CSSProperties} />
      ))}
    </span>
  )
}

/** Big deadline wording for the task panel and the project page. */
export function bigDue(t: Dict, due: string, done: boolean, today: string, masc = false) {
  const s = dueState(due, done, today)
  const text = s.kind === 'done' ? (masc ? t.bDoneM : t.bDone) : s.kind === 'late' ? t.dLate(s.days, masc) : s.kind === 'today' ? t.bToday : s.days === 1 ? t.bTom : t.bIn(s.days)
  return { kind: s.kind, text }
}

export function Empty({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="empty big a">
      <p>{children}</p>
      {action}
    </div>
  )
}

/** Grey blocks while the first answer is on its way. */
export function Skeleton({ rows = 4, className = '' }: { rows?: number; className?: string }) {
  return (
    <div className={`skel ${className}`} aria-hidden="true">
      {Array.from({ length: rows }, (_, i) => (
        <i key={i} style={{ '--i': i } as CSSProperties} />
      ))}
    </div>
  )
}

export function Kbd({ children }: { children: ReactNode }) {
  return <kbd className="kbd">{children}</kbd>
}

/** Numbers count up once when the view opens, then follow the value. */
export function CountUp({ to, fmt }: { to: number; fmt?: (n: number) => string }) {
  const [n, setN] = useState(to)
  const ran = useRef(false)
  useEffect(() => {
    if (ran.current || reducedMotion() || to === 0) {
      ran.current = true
      setN(to)
      return
    }
    ran.current = true
    const t0 = performance.now()
    let raf = 0
    const f = (now: number) => {
      const p = Math.min(1, (now - t0) / 600)
      setN(Math.round(to * (1 - Math.pow(1 - p, 3))))
      if (p < 1) raf = requestAnimationFrame(f)
    }
    raf = requestAnimationFrame(f)
    return () => cancelAnimationFrame(raf)
  }, [to])
  return <>{fmt ? fmt(n) : n}</>
}
