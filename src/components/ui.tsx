import { ArrowClockwise, Check, Flag } from '@phosphor-icons/react'
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { dueState } from '../../shared/dates'
import type { Priority, ProjectStatus, Task, TaskStatus, Tone } from '../../shared/types'
import type { Dict } from '../i18n'
import { fmtDay, fmtFull, fmtShort } from '../lib/format'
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

export const STATUSES: TaskStatus[] = ['todo', 'doing', 'review', 'done']

export const PROJECT_STATUS: { id: ProjectStatus; key: 'pActive' | 'pComing' | 'pHold' | 'pPostponed' | 'pDone' }[] = [
  { id: 'active', key: 'pActive' },
  { id: 'coming', key: 'pComing' },
  { id: 'on_hold', key: 'pHold' },
  { id: 'postponed', key: 'pPostponed' },
  { id: 'done', key: 'pDone' },
]
export const projectStatusName = (t: Dict, s: ProjectStatus) => t[PROJECT_STATUS.find((x) => x.id === s)!.key]

export const priorityOptions = (t: Dict) =>
  (['high', 'normal', 'low'] as Priority[]).map((v) => ({ v, label: t[v], icon: <Flag className={`icon prio-${v}`} weight={v === 'low' ? 'regular' : 'fill'} /> }))

export const PRIO_RANK: Record<Priority, number> = { high: 3, normal: 2, low: 1 }

export const everyone = (task: Task) => [...new Set([task.assigneeId, ...task.assigneeIds, ...task.memberIds])]

/** Twelve rays: the brand mark. */
export function Spark({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={`spark ${className}`} aria-hidden="true">
      {Array.from({ length: 12 }, (_, i) => (
        <rect key={i} x="14.6" y="1.5" width="2.8" height="9" rx="1.4" transform={`rotate(${i * 30} 16 16)`} style={{ '--k': i } as CSSProperties} />
      ))}
    </svg>
  )
}

/** A ring in three parts: none, one or two lit, then solid with a tick. */
export function StatusGlyph({ status }: { status: TaskStatus }) {
  const lit = STATUSES.indexOf(status)
  return (
    <svg className={`sg ${status}`} viewBox="0 0 20 20" aria-hidden="true">
      {status === 'done' ? (
        <>
          <circle cx="10" cy="10" r="9" />
          <path d="M6 10.3l2.8 2.7L14 7.4" />
        </>
      ) : (
        [0, 1, 2].map((i) => <circle key={i} cx="10" cy="10" r="7.6" pathLength="360" strokeDasharray="90 270" transform={`rotate(${i * 120 - 75} 10 10)`} className={i < lit ? 'on' : ''} />)
      )}
    </svg>
  )
}

/** Everyone without a photo gets their own spark: the same rays, a rhythm of their own. */
function Print({ id }: { id: string }) {
  let h = 7
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0
  const period = [2, 3, 4, 6][h % 4]
  const len = (i: number) => {
    const k = i % period
    return k === 0 ? 8.6 : [3.2, 5.2, 7][(h >>> (3 + k * 2)) % 3]
  }
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true">
      {Array.from({ length: 12 }, (_, i) => (
        <rect key={i} x="14.75" y={13 - len(i)} width="2.5" height={len(i)} rx="1.25" transform={`rotate(${i * 30} 16 16)`} />
      ))}
    </svg>
  )
}

export function Avatar({ id, size, online }: { id: string; size?: number; online?: boolean }) {
  const { person } = useStore()
  const p = person(id)
  if (!p) return null
  return (
    <span className="av" style={{ background: p.photoUrl ? undefined : p.color, ...(size ? { '--av': `${size}px` } : {}) } as CSSProperties} title={p.name} role="img" aria-label={p.name}>
      {p.photoUrl ? <img src={p.photoUrl} alt="" /> : <Print id={p.id} />}
      {online && <i className="on" />}
    </span>
  )
}

export function Avatars({ ids, max = 3, size }: { ids: string[]; max?: number; size?: number }) {
  const list = [...new Set(ids)]
  const extra = list.length - max
  return (
    <span className="avs" style={size ? ({ '--av': `${size}px` } as CSSProperties) : undefined}>
      {list.slice(0, extra > 0 ? max : list.length).map((id) => (
        <Avatar key={id} id={id} />
      ))}
      {extra > 0 && <span className="av more tnum">+{extra}</span>}
    </span>
  )
}

/** One person by name, a group by faces. */
export function Who({ ids }: { ids: string[] }) {
  const { person } = useStore()
  const list = [...new Set(ids)]
  return (
    <span className="who">
      <Avatars ids={list} />
      {list.length === 1 && <span>{person(list[0])?.name.split(' ')[0]}</span>}
    </span>
  )
}

/** A category: its colour and its name, or its colour beside another name when there is no room for both. */
export function Cat({ id, name }: { id: string; name?: string }) {
  const { category } = useStore()
  const c = category(id)
  if (!c) return null
  return (
    <span className="cat" title={c.name}>
      <i style={{ background: TONE[c.tone][2] }} />
      <span dir="auto">{name ?? c.name}</span>
    </span>
  )
}

/** When something is due, in the fewest words that are still exact. */
export function Due({ due, done, masc, doneAt }: { due: string; done: boolean; masc?: boolean; doneAt?: number | null }) {
  const { t, lang, today } = useStore()
  const s = dueState(due, done, today)
  const text =
    s.kind === 'done'
      ? fmtShort(lang, doneAt ?? due)
      : s.kind === 'late'
        ? t.dLate(s.days, masc)
        : s.kind === 'today'
          ? t.dToday
          : s.days === 1
            ? t.dTom
            : s.days < 7
              ? fmtDay(lang, due)
              : fmtShort(lang, due)
  return (
    <span className={`due ${s.kind === 'soon' && s.days > 1 ? 'near' : s.kind} tnum`} title={fmtFull(lang, due)}>
      {s.kind === 'done' && <Check className="icon" weight="bold" />}
      {text}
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

export function Prio({ priority }: { priority: Priority }) {
  const { t } = useStore()
  if (priority !== 'high') return null
  return <Flag className="icon prio" weight="fill" aria-label={`${t.priority}: ${t.high}`} />
}

/** Big deadline wording. */
export function bigDue(t: Dict, due: string, done: boolean, today: string, masc = false) {
  const s = dueState(due, done, today)
  const text = s.kind === 'done' ? (masc ? t.bDoneM : t.bDone) : s.kind === 'late' ? t.dLate(s.days, masc) : s.kind === 'today' ? t.bToday : s.days === 1 ? t.bTom : t.bIn(s.days)
  return { kind: s.kind, days: s.days, text }
}

export function Empty({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="empty a">
      <Spark />
      <p>{children}</p>
      {action}
    </div>
  )
}

/** Grey rows while the first answer is on its way. */
export function Skeleton({ rows = 5, className = '' }: { rows?: number; className?: string }) {
  return (
    <div className={`box skel ${className}`} aria-hidden="true">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} style={{ '--i': i } as CSSProperties}>
          <i />
          <span>
            <b style={{ width: `${62 - ((i * 17) % 34)}%` }} />
            <b style={{ width: `${34 - ((i * 11) % 16)}%` }} />
          </span>
        </div>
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
      const p = Math.min(1, (now - t0) / 700)
      setN(Math.round(to * (1 - Math.pow(1 - p, 3))))
      if (p < 1) raf = requestAnimationFrame(f)
    }
    raf = requestAnimationFrame(f)
    return () => cancelAnimationFrame(raf)
  }, [to])
  return <>{fmt ? fmt(n) : n}</>
}
