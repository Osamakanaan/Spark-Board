import { X } from '@phosphor-icons/react'
import { createContext, useContext, useEffect, useRef, type FormEvent, type ReactNode } from 'react'
import { useLayer, usePresence } from '../lib/hooks'
import { useStore } from '../store'

const Leaving = createContext(false)

/** Shows its child while there is a value, and for a moment after, so it can animate out. */
export function Keep<T>({ value, children }: { value: T | null | undefined | false; children: (v: T) => ReactNode }) {
  const last = useRef<T | null>(null)
  if (value) last.current = value
  const { shown, leaving } = usePresence(!!value)
  if (!shown || last.current === null) return null
  return <Leaving.Provider value={leaving}>{children(last.current)}</Leaving.Provider>
}

const FOCUSABLE = 'a[href],button:not(:disabled),input:not(:disabled):not([hidden]),textarea:not(:disabled),[tabindex]:not([tabindex="-1"])'

/**
 * The one overlay. On a desktop it is a centred box, or a panel on the far side; on a phone it is a sheet
 * that comes up from the bottom and can be dragged away.
 */
export function Sheet({
  title,
  head,
  label,
  side,
  top,
  onClose,
  onSubmit,
  footer,
  busy,
  children,
}: {
  title?: ReactNode
  /** Replaces the title in the top row. */
  head?: ReactNode
  label: string
  side?: boolean
  /** Hangs from the top: for searching, where the list under the field changes height. */
  top?: boolean
  onClose: () => void
  onSubmit?: (e: FormEvent) => void
  footer?: ReactNode
  busy?: boolean
  children: ReactNode
}) {
  const { t } = useStore()
  const leaving = useContext(Leaving)
  const box = useRef<HTMLFormElement>(null)
  const from = useRef<number | null>(null)
  const close = () => !busy && onClose()
  useLayer(!leaving, close)

  useEffect(() => {
    const before = document.activeElement as HTMLElement | null
    const el = box.current
    const trap = (e: KeyboardEvent) => {
      if (e.key !== 'Tab' || !el || !el.contains(document.activeElement)) return
      const all = [...el.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((x) => x.offsetParent !== null)
      if (!all.length) return
      const edge = e.shiftKey ? all[0] : all[all.length - 1]
      if (document.activeElement === edge) {
        e.preventDefault()
        ;(e.shiftKey ? all[all.length - 1] : all[0]).focus()
      }
    }
    if (el && !el.contains(document.activeElement)) (el.querySelector<HTMLElement>('[data-first]') ?? el).focus({ preventScroll: true })
    document.addEventListener('keydown', trap)
    document.documentElement.classList.add('locked')
    return () => {
      document.removeEventListener('keydown', trap)
      if (!document.querySelector('.layer:not([data-leaving])')) document.documentElement.classList.remove('locked')
      before?.focus?.({ preventScroll: true })
    }
  }, [])

  const drag = {
    onPointerDown: (e: React.PointerEvent) => {
      if (!matchMedia('(max-width: 767px)').matches || (e.target as HTMLElement).closest('button,a,input,textarea')) return
      from.current = e.clientY
      e.currentTarget.setPointerCapture(e.pointerId)
    },
    onPointerMove: (e: React.PointerEvent) => {
      if (from.current === null || !box.current) return
      box.current.style.transition = 'none'
      box.current.style.transform = `translateY(${Math.max(0, e.clientY - from.current)}px)`
    },
    onPointerUp: (e: React.PointerEvent) => {
      if (from.current === null || !box.current) return
      const dy = e.clientY - from.current
      from.current = null
      box.current.style.transition = 'transform .22s var(--ease)'
      if (dy > 96) {
        box.current.style.transform = 'translateY(100%)'
        close()
      } else box.current.style.transform = ''
    },
  }

  return (
    <div className={`layer ${side ? 'layer-side' : top ? 'layer-top' : ''}`} data-leaving={leaving || undefined}>
      <div className="scrim" onClick={close} />
      <form
        ref={box}
        className="sheet"
        role="dialog"
        aria-modal="true"
        aria-label={label}
        tabIndex={-1}
        noValidate
        onSubmit={(e) => {
          e.preventDefault()
          onSubmit?.(e)
        }}
      >
        <div className="sheet-h" {...drag}>
          <span className="grab" />
          {head ?? <h2>{title}</h2>}
          <button type="button" className="ibtn x" onClick={close} aria-label={t.close} title={t.close}>
            <X className="icon" weight="bold" />
          </button>
        </div>
        <div className="sheet-b">{children}</div>
        {footer && <div className="sheet-f">{footer}</div>}
      </form>
    </div>
  )
}
