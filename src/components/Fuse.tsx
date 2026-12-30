import { Children, useMemo, useRef, type CSSProperties, type ReactNode } from 'react'
import { addDays, daysBetween, dueState, fromDay, toDay } from '../../shared/dates'
import type { Task } from '../../shared/types'
import { fmtFull, fmtShort, weekStart } from '../lib/format'
import { useWidth } from '../lib/hooks'
import { useStore } from '../store'
import { Spark } from './ui'

/** The day something was created, never after its deadline. */
export const startDay = (createdAt: number, due: string) => {
  const d = toDay(new Date(createdAt))
  return d < due ? d : due
}

export type Mark = { day: string; state: 'open' | 'late' | 'today' | 'done'; label: string }
type Axis = { from: string; to: string }

/**
 * A deadline drawn as a fuse. One tick is one day, from the start to the deadline: days gone are faint, days
 * left are solid, the spark sits on today, and days past the deadline turn red. Tall ticks mark something due.
 * On a shared scale (`axis`) the page draws today itself, so the fuse leaves its spark out.
 */
export function Fuse({
  start,
  due,
  done = false,
  marks = [],
  moves = [],
  axis,
  labels = true,
  spark = 20,
  className = '',
}: {
  start: string
  due: string
  done?: boolean
  marks?: Mark[]
  /** Earlier deadlines this one replaced. */
  moves?: string[]
  /** Draw on a shared scale instead of its own. */
  axis?: Axis
  labels?: boolean
  /** How big today's spark is, in pixels. */
  spark?: number
  className?: string
}) {
  const { t, lang, today } = useStore()
  const ref = useRef<HTMLDivElement>(null)
  const w = useWidth(ref)
  const late = !done && due < today
  const from = axis?.from ?? (start === due && !late ? addDays(due, -1) : start)
  const to = axis?.to ?? (late ? today : due)
  const days = Math.max(1, daysBetween(from, to)) + 1
  // One tick per day while there is room for it, otherwise every 2nd, 3rd… day.
  const step = w ? Math.max(1, Math.ceil(days / Math.floor(w / 6))) : 1
  const n = Math.ceil(days / step)
  const showSpark = !axis && !done && today >= from
  const cell = Math.max(0, w - 4) / Math.max(1, n - 1)

  const ticks = useMemo(() => {
    const at = (day: string) => Math.floor(daysBetween(from, day) / step)
    const dueAt = at(due)
    const startAt = at(start)
    const nowAt = at(today)
    const byTick = new Map<number, Mark[]>()
    for (const m of marks) byTick.set(at(m.day), [...(byTick.get(at(m.day)) ?? []), m])
    const wasAt = new Map(moves.map((d) => [at(d), d]))
    // The spark stays inside the fuse's own edges and hides the ticks under it.
    const sparkAt = Math.min(Math.max(nowAt * cell, spark / 2), w - spark / 2)
    const under = (k: number) => showSpark && Math.abs(k * cell - sparkAt) < spark / 2 + 2
    return Array.from({ length: n }, (_, k) => {
      const day = addDays(from, k * step)
      const cls: string[] = []
      const title: string[] = []
      if (k < startAt || k > Math.max(dueAt, late ? nowAt : dueAt) || under(k)) cls.push('off')
      else if (k > dueAt) cls.push('over')
      else if (k < nowAt || done) cls.push('gone')
      if (step === 1 && fromDay(day).getDay() === weekStart(lang)) cls.push('wk')
      const here = byTick.get(k)
      if (here) {
        const worst = here.find((m) => m.state === 'late') ?? here.find((m) => m.state === 'today') ?? here.find((m) => m.state === 'open') ?? here[0]
        cls.push('mark', `m-${worst.state}`)
        title.push(...here.map((m) => m.label))
      }
      if (wasAt.has(k) && k !== dueAt) {
        cls.push('was')
        title.push(t.was(fmtShort(lang, wasAt.get(k)!)))
      }
      if (k === dueAt) {
        cls.push('end')
        title.push(t.dueOn(fmtFull(lang, due)))
      }
      return { k, cls: cls.join(' '), title: title.join('\n') || undefined }
    })
  }, [from, to, step, n, cell, w, spark, showSpark, due, start, today, done, late, lang, marks, moves]) // eslint-disable-line react-hooks/exhaustive-deps

  const pct = (Math.floor(daysBetween(from, today) / step) / Math.max(1, n - 1)) * 100

  return (
    <div ref={ref} className={`fuse ${axis ? 'on-axis' : ''} ${done ? 'is-done' : late ? 'is-late' : ''} ${className}`} style={{ '--n': n, '--p': `${pct}%`, '--sp': `${spark}px` } as CSSProperties}>
      <div className="fuse-t" aria-hidden="true">
        {ticks.map((x) => (
          <i key={x.k} className={x.cls} title={x.title} style={{ '--k': x.k } as CSSProperties} />
        ))}
        {showSpark && (
          <span className="fuse-now">
            <Spark />
          </span>
        )}
      </div>
      {labels && (
        <div className="fuse-l tnum">
          <span>{fmtShort(lang, start)}</span>
          <span>{late ? `${t.dToday}` : fmtShort(lang, due)}</span>
        </div>
      )}
    </div>
  )
}

/** The same fuse, small: how much of the time is left. */
export function MiniFuse({ start, due, done, ticks = 18 }: { start: string; due: string; done: boolean; ticks?: number }) {
  const { today } = useStore()
  if (done) return null
  const total = Math.max(1, daysBetween(start, due))
  const late = due < today
  const left = late ? 0 : Math.max(due === today ? 1 : 2, Math.round((daysBetween(today, due) / total) * ticks))
  const gone = Math.max(0, ticks - left)
  return (
    <span className={`mf ${late ? 'late' : due === today ? 'now' : ''}`} aria-hidden="true">
      {Array.from({ length: ticks }, (_, k) => (
        <i key={k} className={k < gone ? 'gone' : k === gone ? 'at' : ''} />
      ))}
    </span>
  )
}

/** The brand spark as a progress dial: twelve rays, lit as work gets finished. */
export function Dial({ value, size = 44, tone = '', children }: { value: number; size?: number; tone?: '' | 'late' | 'done' | 'idle'; children?: ReactNode }) {
  const lit = value >= 1 ? 12 : value <= 0 ? 0 : Math.min(11, Math.max(1, Math.round(value * 12)))
  const open = Children.count(children) > 0
  return (
    <span className={`dial ${tone}`} style={{ width: size, height: size }}>
      <svg viewBox="0 0 32 32" aria-hidden="true">
        {Array.from({ length: 12 }, (_, i) => (
          <rect
            key={i}
            x={open ? 15 : 14.6}
            y="1.2"
            width={open ? 2 : 2.8}
            height={open ? 4.6 : 9}
            rx="1.2"
            className={i < lit ? 'on' : ''}
            style={{ '--k': i } as CSSProperties}
            transform={`rotate(${i * 30} 16 16)`}
          />
        ))}
      </svg>
      {open && <b className="tnum">{children}</b>}
    </span>
  )
}

/** One tick per open task, late ones first. */
export function Ticks({ tasks }: { tasks: Task[] }) {
  const { today } = useStore()
  return (
    <span className="ticks" aria-hidden="true">
      {[...tasks]
        .sort((a, b) => a.due.localeCompare(b.due))
        .map((x, k) => (
          <i key={x.id} className={dueState(x.due, false, today).kind} style={{ '--k': k } as CSSProperties} />
        ))}
    </span>
  )
}
