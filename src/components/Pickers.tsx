import { CalendarBlank, CaretDown, CaretLeft, CaretRight, Check } from '@phosphor-icons/react'
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { addDays, fromDay, toDay } from '../../shared/dates'
import { fmtMonth, fmtPick } from '../lib/format'
import { useStore } from '../store'
import { Avatar, Avatars } from './ui'

/** A popover anchored to a button: flips above when there is no room, closes on outside click, Escape or scroll. */
function usePopover() {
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
    let left = rtl ? b.right - w : b.left
    left = Math.max(12, Math.min(left, innerWidth - w - 12))
    let top = b.bottom + 6
    if (top + h > innerHeight - 12 && b.top - h - 6 > 12) {
      top = b.top - h - 6
      p.style.transformOrigin = 'bottom center'
    } else p.style.transformOrigin = 'top center'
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
  const render = (children: ReactNode, role: string) =>
    open
      ? createPortal(
          <div className="pop" ref={pop} role={role}>
            {children}
          </div>,
          document.body,
        )
      : null
  return { open, setOpen, btn, close, render }
}

export type Option<V extends string> = { v: V; label: string; sw?: string; who?: string; icon?: ReactNode }

export function Dropdown<V extends string>(props: {
  value: V | null
  options: Option<V>[]
  onChange: (v: V) => void
  className?: string
  icon?: ReactNode
  placeholder?: string
  label?: string
  /** Show this instead of the chosen option's label. */
  display?: string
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
    props.onChange(v)
  }
  const onKey = (e: React.KeyboardEvent) => {
    const n = props.options.length
    if (!open) {
      if (e.key === 'ArrowDown') {
        e.preventDefault()
        setOpen(true)
      }
      return
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setHi((hi + 1) % n)
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setHi((hi - 1 + n) % n)
    } else if (e.key === 'Enter') {
      e.preventDefault()
      pick(props.options[hi].v)
    } else if (e.key === 'Escape') {
      e.preventDefault()
      e.stopPropagation()
      close()
    } else if (e.key === 'Tab') setOpen(false)
  }

  return (
    <>
      <button
        type="button"
        ref={btn}
        className={`dd ${props.className ?? ''}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={props.label}
        onClick={() => setOpen(!open)}
        onKeyDown={onKey}
      >
        {props.icon}
        {cur?.sw && <span className="sw" style={{ background: cur.sw }} />}
        {cur?.who && <Avatar id={cur.who} />}
        <span className="lab">{props.display ?? cur?.label ?? props.placeholder ?? t.choose}</span>
        <CaretDown className="icon car" weight="bold" />
      </button>
      {render(
        props.options.map((o, i) => (
          <button
            key={o.v}
            type="button"
            className={`opt ${i === hi ? 'hi' : ''}`}
            role="option"
            aria-selected={o.v === props.value}
            onMouseEnter={() => setHi(i)}
            onClick={() => pick(o.v)}
          >
            {o.sw && <span className="sw" style={{ background: o.sw }} />}
            {o.who && <Avatar id={o.who} />}
            {o.icon}
            <span>{o.label}</span>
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
  const { open, setOpen, btn, close, render } = usePopover()
  const [hi, setHi] = useState(0)
  const selected = new Set(props.value)
  const keep = new Set(props.includeIds ?? props.value)
  const list = people.filter((p) => p.active || keep.has(p.id))
  const sep = lang === 'ar' ? '، ' : ', '
  const names = props.value.map((id) => person(id)?.name).filter(Boolean).join(sep)

  useEffect(() => {
    if (open) setHi(0)
  }, [open])

  const toggle = (id: string) => {
    if (selected.has(id)) {
      if (props.value.length <= 1) return
      props.onChange(props.value.filter((x) => x !== id))
    } else {
      props.onChange([...props.value, id])
    }
  }

  const onKey = (e: React.KeyboardEvent) => {
    const n = list.length
    if (!open) {
      if (e.key === 'ArrowDown') {
        e.preventDefault()
        setOpen(true)
      }
      return
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setHi((hi + 1) % n)
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setHi((hi - 1 + n) % n)
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      if (list[hi]) toggle(list[hi].id)
    } else if (e.key === 'Escape') {
      e.preventDefault()
      e.stopPropagation()
      close()
    } else if (e.key === 'Tab') setOpen(false)
  }

  return (
    <>
      <button
        type="button"
        ref={btn}
        className={`dd ${props.className ?? ''}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={props.label}
        onClick={() => setOpen(!open)}
        onKeyDown={onKey}
      >
        {props.value.length > 0 && <Avatars ids={props.value} />}
        <span className="lab">{names || t.choose}</span>
        <CaretDown className="icon car" weight="bold" />
      </button>
      {render(
        list.map((p, i) => {
          const on = selected.has(p.id)
          return (
            <button
              key={p.id}
              type="button"
              className={`opt ${i === hi ? 'hi' : ''}`}
              role="option"
              aria-selected={on}
              onMouseEnter={() => setHi(i)}
              onClick={() => toggle(p.id)}
            >
              <Avatar id={p.id} />
              <span>{p.name}</span>
              <Check className="icon ck" weight="bold" />
            </button>
          )
        }),
        'listbox',
      )}
    </>
  )
}

/** Monday-first month grid, days before `min` disabled, with quick picks. */
export function DatePicker(props: { value: string | null; min?: string; onChange: (d: string) => void; className?: string; label?: string }) {
  const { t, lang, today } = useStore()
  const { open, setOpen, btn, close, render } = usePopover()
  const base = fromDay(props.value ?? props.min ?? today)
  const [month, setMonth] = useState(new Date(base.getFullYear(), base.getMonth(), 1))

  useEffect(() => {
    if (open) setMonth(new Date(base.getFullYear(), base.getMonth(), 1))
  }, [open]) // eslint-disable-line react-hooks/exhaustive-deps

  const pick = (d: string) => {
    close()
    props.onChange(d)
  }
  const start = new Date(month)
  start.setDate(1 - ((month.getDay() + 6) % 7))
  const cells = Array.from({ length: 42 }, (_, i) => {
    const x = new Date(start)
    x.setDate(start.getDate() + i)
    return x
  })
  const fri = (5 - fromDay(today).getDay() + 7) % 7 || 7
  const quick = [0, 1, fri, 7, 14].map((n, i) => ({ d: addDays(today, n), label: t.q[i] })).filter((q) => !props.min || q.d >= props.min)

  return (
    <>
      <button
        type="button"
        ref={btn}
        className={`dd ${props.className ?? ''}`}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={props.label}
        onClick={() => setOpen(!open)}
        onKeyDown={(e) => {
          if (e.key === 'Escape' && open) {
            e.stopPropagation()
            close()
          }
        }}
      >
        <CalendarBlank className="icon" />
        <span className="lab tnum">{props.value ? fmtPick(lang, props.value) : t.pick}</span>
        <CaretDown className="icon car" weight="bold" />
      </button>
      {render(
        <div className="dp">
          <div className="dp-h">
            <button type="button" aria-label={t.prev} onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))}>
              <CaretLeft className="icon flip" weight="bold" />
            </button>
            <b>{fmtMonth(lang, month)}</b>
            <button type="button" aria-label={t.next} onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))}>
              <CaretRight className="icon flip" weight="bold" />
            </button>
          </div>
          <div className="dp-g">
            {t.wd.map((w) => (
              <span key={w} className="w">
                {w.slice(0, lang === 'ar' ? 3 : 2)}
              </span>
            ))}
            {cells.map((x) => {
              const d = toDay(x)
              return (
                <button
                  key={d}
                  type="button"
                  className={`tnum ${x.getMonth() !== month.getMonth() ? 'out' : ''} ${d === today ? 'today' : ''} ${d === props.value ? 'sel' : ''}`}
                  disabled={!!props.min && d < props.min}
                  onClick={() => pick(d)}
                >
                  {x.getDate()}
                </button>
              )
            })}
          </div>
          {quick.length > 0 && (
            <div className="dp-q">
              {quick.map((q) => (
                <button key={q.label} type="button" onClick={() => pick(q.d)}>
                  {q.label}
                </button>
              ))}
            </div>
          )}
        </div>,
        'dialog',
      )}
    </>
  )
}
