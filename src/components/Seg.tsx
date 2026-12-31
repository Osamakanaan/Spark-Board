import { useRef, type ReactNode } from 'react'
import { useThumb } from '../lib/hooks'
import { useStore } from '../store'

/** A few choices side by side; the thumb slides to the chosen one. */
export function Seg<T extends string>({
  value,
  options,
  onChange,
  label,
  className = '',
}: {
  value: T
  options: { v: T; label: string; icon?: ReactNode }[]
  onChange: (v: T, from: HTMLElement) => void
  label: string
  className?: string
}) {
  const { lang } = useStore()
  const ref = useRef<HTMLDivElement>(null)
  useThumb(ref, '[aria-pressed="true"]', [value, lang, options.length])
  return (
    <div className={`seg ${className}`} ref={ref} role="group" aria-label={label}>
      <span className="thumb" />
      {options.map((o) => (
        <button key={o.v} type="button" aria-pressed={o.v === value} onClick={(e) => onChange(o.v, e.currentTarget)}>
          {o.icon}
          {o.label}
        </button>
      ))}
    </div>
  )
}
