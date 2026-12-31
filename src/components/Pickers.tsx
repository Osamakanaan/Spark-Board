import { CalendarBlank, CaretDown, CaretLeft, CaretRight, Check } from '@phosphor-icons/react'
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { addDays, fromDay, toDay } from '../../shared/dates'
import type { Lang } from '../../shared/types'
import { fmtMonth, fmtPick, fmtShort, weekOf, weekStart } from '../lib/format'
import { useLayer } from '../lib/hooks'
import { useStore } from '../store'
import { Avatar, Avatars } from './ui'

/** A popover anchored to a button: flips above when there is no room, closes on outside click, Escape or scroll. */
export function usePopover() {
  const [open, setOpen] = useState(false)
  const btn = useRef<HTMLButtonElement>(null)
  const pop = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    if (!open || !btn.current || !pop.current) return
    const b = btn.current.getBoundingClientRect()
    const p = pop.current
    p.style.minWidth = `${b.width}px`
    const w = Math.max(p.offsetWidth, b.width)
    const h = p.offsetHeight
    const rtl = document.documentElement.dir === 'rtl'
    // Line up with the start of the button, or with its end when the start would run off the screen.
    let left = rtl ? b.right - w : b.left
    if (left + w > innerWidth - 12) left = b.right - w
    if (left < 12) left = b.left
    left = Math.max(12, Math.min(left, innerWidth - w - 12))
    let top = b.bottom + 6
    if (top + h > innerHeight - 12 && b.top - h - 6 > 12) {
      top = b.top - h - 6
      p.style.transformOrigin = 'bottom center'
    } else {
      top = Math.max(12, Math.min(top, innerHeight - h - 12))
      p.style.transformOrigin = 'top center'
    }
    p.style.left = `${left}px`
    p.style.top = `${top}px`
  })

  useEffect(() => {
    if (!open) return
    const down = (e: PointerEvent) => {
      const el = e.target as Node
      if (!pop.current?.contains(el) && !btn.current?.contains(el)) setOpen(false)
    }
    const scroll = (e: Event) => {
      if (!pop.current?.contains(e.target as Node)) setOpen(false)
    }
    const close = () => setOpen(false)
    document.addEventListener('pointerdown', down)
    document.addEventListener('scroll', scroll, true)
    window.addEventListener('resize', close)
    return () => {
      document.removeEventListener('pointerdown', down)
      document.removeEventListener('scroll', scroll, true)
      window.removeEventListener('resize', close)
    }
  }, [open])

  const close = (focus = true) => {
    setOpen(false)
    if (focus) btn.current?.focus()
  }
  useLayer(open, close)

  const render = (children: ReactNode, role: string, className = '') =>
    open
      ? createPortal(
          <div className={`pop ${className}`} ref={pop} role={role}>
            {children}
          </div>,
          document.body,
        )
      : null
  return { open, setOpen, btn, close, render }
}

/** Arrow keys, Enter and Tab for an open list. */
function listKeys(e: React.KeyboardEvent, o: { open: boolean; setOpen: (v: boolean) => void; n: number; hi: number; setHi: (n: number) => void; pick: (i: number) => void; space?: boolean }) {
  if (!o.open) {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      o.setOpen(true)
    }
    return
  }
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault()
    o.setHi((o.hi + (e.key === 'ArrowDown' ? 1 : o.n - 1)) % o.n)
  } else if (e.key === 'Enter' || (o.space && e.key === ' ')) {
    e.preventDefault()
    o.pick(o.hi)
  } else if (e.key === 'Tab') o.setOpen(false)
}

export type Option<V extends string> = { v: V; label: string; sw?: string; who?: string; icon?: ReactNode }

function Mark({ o }: { o: { sw?: string; who?: string; icon?: ReactNode } }) {
  return (
    <>
      {o.sw && <span className="sw" style={{ background: o.sw }} />}
      {o.who && <Avatar id={o.who} />}
      {o.icon}
    </>
  )
}

export function Dropdown<V extends string>(props: {
  value: V | null
  options: Option<V>[]
  onChange: (v: V) => void
  className?: string
  icon?: ReactNode
  placeholder?: string
  label?: string
}) {
  const { t } = useStore()
  const { open, setOpen, btn, close, render } = usePopover()
  const [hi, setHi] = useState(0)
  const cur = props.options.find((o) => o.v === props.value)

  useEffect(() => {
    if (open) setHi(Math.max(0, props.options.findIndex((o) => o.v === props.value)))
  }, [open]) // eslint-disable-line react-hooks/exhaustive-deps

  const pick = (v: V) => {
    close()
    if (v !== props.value) props.onChange(v)
  }

  return (
    <>
      <button
        type="button"
        ref={btn}
        className={`dd ${props.className ?? ''}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={props.label ? `${props.label}: ${cur?.label ?? t.choose}` : undefined}
        title={props.label}
        onClick={() => setOpen(!open)}
        onKeyDown={(e) => listKeys(e, { open, setOpen, n: props.options.length, hi, setHi, pick: (i) => pick(props.options[i].v) })}
      >
        {props.icon ?? (cur && <Mark o={cur} />)}
        <span className="lab">{cur?.label ?? props.placeholder ?? t.choose}</span>
        <CaretDown className="icon car" weight="bold" />
      </button>
      {render(
        props.options.map((o, i) => (
          <button key={o.v} type="button" className={`opt ${i === hi ? 'hi' : ''}`} role="option" aria-selected={o.v === props.value} onMouseEnter={() => setHi(i)} onClick={() => pick(o.v)}>
            <Mark o={o} />
            <span dir="auto">{o.label}</span>
            <Check className="icon ck" weight="bold" />
          </button>
        )),
        'listbox',
      )}
    </>
  )
}

/** Multi-select people picker; stays open while toggling and keeps at least one person selected. */
export function PeoplePicker(props: {
  value: string[]
  onChange: (ids: string[]) => void
  className?: string
  label?: string
  /** Include inactive people who are already selected so they can still be seen or removed. */
  includeIds?: string[]
}) {
  const { people, person, lang, t } = useStore()
  const { open, setOpen, btn, render } = usePopover()
  const [hi, setHi] = useState(0)
  const selected = new Set(props.value)
  const keep = new Set(props.includeIds ?? props.value)
  const list = people.filter((p) => p.active || keep.has(p.id))
  const names = props.value
    .map((id) => person(id)?.name)
    .filter(Boolean)
    .join(lang === 'ar' ? '، ' : ', ')

  useEffect(() => {
    if (open) setHi(0)
  }, [open])

  const toggle = (id: string) => {
    if (!selected.has(id)) props.onChange([...props.value, id])
    else if (props.value.length > 1) props.onChange(props.value.filter((x) => x !== id))
  }

  return (
    <>
      <button
        type="button"
        ref={btn}
        className={`dd ${props.className ?? ''}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={props.label ? `${props.label}: ${names || t.choose}` : undefined}
        title={props.label}
        onClick={() => setOpen(!open)}
        onKeyDown={(e) => listKeys(e, { open, setOpen, n: list.length, hi, setHi, pick: (i) => list[i] && toggle(list[i].id), space: true })}
      >
        {props.value.length > 0 && <Avatars ids={props.value} />}
        <span className="lab">{names || t.choose}</span>
        <CaretDown className="icon car" weight="bold" />
      </button>
      {render(
        list.map((p, i) => (
          <button key={p.id} type="button" className={`opt ${i === hi ? 'hi' : ''}`} role="option" aria-selected={selected.has(p.id)} onMouseEnter={() => setHi(i)} onClick={() => toggle(p.id)}>
            <Avatar id={p.id} />
            <span dir="auto">{p.name}</span>
            <Check className="icon ck" weight="bold" />
          </button>
        )),
        'listbox',
      )}
    </>
  )
}

/** Whole weeks covering a month. */
export function monthCells(month: Date, lang: Lang) {
  const start = new Date(month)
  start.setDate(1 - ((month.getDay() - weekStart(lang) + 7) % 7))
  const cells: Date[] = []
  for (let i = 0; i < 42; i++) {
    const x = new Date(start)
    x.setDate(start.getDate() + i)
    if (i >= 28 && i % 7 === 0 && x.getMonth() !== month.getMonth()) break
    cells.push(x)
  }
  return cells
}
export const firstOf = (d: Date, shift = 0) => new Date(d.getFullYear(), d.getMonth() + shift, 1)

function MonthGrid({ value, min, onPick }: { value: string | null; min?: string; onPick: (d: string) => void }) {
  const { t, lang, today } = useStore()
  const base = fromDay(value ?? min ?? today)
  const [month, setMonth] = useState(() => firstOf(base))
  return (
    <div className="dp">
      <div className="dp-h">
        <b>{fmtMonth(lang, month)}</b>
        <button type="button" aria-label={t.prev} onClick={() => setMonth(firstOf(month, -1))}>
          <CaretLeft className="icon flip" weight="bold" />
        </button>
        <button type="button" aria-label={t.next} onClick={() => setMonth(firstOf(month, 1))}>
          <CaretRight className="icon flip" weight="bold" />
        </button>
      </div>
      <div className="dp-g">
        {weekOf(lang, t.wdS).map((w) => (
          <span key={w} className="w">
            {w}
          </span>
        ))}
        {monthCells(month, lang).map((x) => {
          const d = toDay(x)
          return (
            <button
              key={d}
              type="button"
              className={`tnum ${x.getMonth() !== month.getMonth() ? 'out' : ''} ${d === today ? 'today' : ''} ${d === value ? 'sel' : ''}`}
              disabled={!!min && d < min}
              onClick={() => onPick(d)}
            >
              {x.getDate()}
            </button>
          )
        })}
      </div>
    </div>
  )
}

function quickDays(today: string, labels: string[]) {
  const fri = (5 - fromDay(today).getDay() + 7) % 7 || 7
  const list = [0, 1, fri, 7, 14].map((n, i) => ({ d: addDays(today, n), label: labels[i] }))
  // On a Thursday "Friday" is also "Tomorrow": keep the first name only.
  return list.filter((q, i) => list.findIndex((x) => x.d === q.d) === i)
}

/** A field that opens the month grid, with quick picks under it. */
export function DatePicker(props: { value: string | null; min?: string; onChange: (d: string) => void; className?: string; label?: string }) {
  const { t, lang, today } = useStore()
  const { open, setOpen, btn, close, render } = usePopover()
  const quick = quickDays(today, t.q).filter((q) => !props.min || q.d >= props.min)
  const pick = (d: string) => {
    close()
    props.onChange(d)
  }
  return (
    <>
      <button type="button" ref={btn} className={`dd ${props.className ?? ''}`} aria-haspopup="dialog" aria-expanded={open} aria-label={props.label} onClick={() => setOpen(!open)}>
        <CalendarBlank className="icon" />
        <span className="lab tnum">{props.value ? fmtPick(lang, props.value) : t.pick}</span>
        <CaretDown className="icon car" weight="bold" />
      </button>
      {render(
        <>
          <MonthGrid value={props.value} min={props.min} onPick={pick} />
          {quick.length > 0 && (
            <div className="dp-q">
              {quick.map((q) => (
                <button key={q.label} type="button" onClick={() => pick(q.d)}>
                  {q.label}
                </button>
              ))}
            </div>
          )}
        </>,
        'dialog',
        'pad',
      )}
    </>
  )
}

/** A deadline in one tap: the usual days as buttons, any other day from the month grid. */
export function DayChips({ value, onChange, label }: { value: string | null; onChange: (d: string) => void; label: string }) {
  const { t, lang, today } = useStore()
  const { open, setOpen, btn, close, render } = usePopover()
  const quick = quickDays(today, t.q)
  const other = value && !quick.some((q) => q.d === value) ? value : null
  return (
    <div className="chips-d" role="group" aria-label={label}>
      {quick.map((q) => (
        <button key={q.d} type="button" className="chip-d" aria-pressed={q.d === value} onClick={() => onChange(q.d)}>
          <b>{q.label}</b>
          <small className="tnum">{fmtShort(lang, q.d)}</small>
        </button>
      ))}
      <button type="button" ref={btn} className="chip-d" aria-pressed={!!other} aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(!open)}>
        <b>{other ? fmtShort(lang, other) : t.otherDate}</b>
        <small>
          <CalendarBlank className="icon" />
        </small>
      </button>
      {render(
        <MonthGrid
          value={value}
          min={today}
          onPick={(d) => {
            close()
            onChange(d)
          }}
        />,
        'dialog',
        'pad',
      )}
    </div>
  )
}
