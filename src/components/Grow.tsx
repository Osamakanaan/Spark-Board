import { useLayoutEffect, useRef, type TextareaHTMLAttributes } from 'react'

/** A text area as tall as its text. */
export function Grow(props: TextareaHTMLAttributes<HTMLTextAreaElement> & { oneLine?: boolean }) {
  const { oneLine, ...rest } = props
  const ref = useRef<HTMLTextAreaElement>(null)
  const fit = () => {
    const el = ref.current
    if (!el) return
    el.style.height = '0'
    el.style.height = `${el.scrollHeight}px`
  }
  useLayoutEffect(fit)
  return (
    <textarea
      dir="auto"
      rows={1}
      {...rest}
      ref={ref}
      onInput={fit}
      onKeyDown={(e) => {
        rest.onKeyDown?.(e)
        if (oneLine && e.key === 'Enter') {
          e.preventDefault()
          e.currentTarget.blur()
        }
      }}
    />
  )
}

/** Text that saves itself when you leave it. */
export function EditText({ value, onSave, required, ...rest }: Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'value'> & { value: string; onSave: (v: string) => void; required?: boolean; oneLine?: boolean }) {
  return (
    <Grow
      key={value}
      defaultValue={value}
      {...rest}
      onBlur={(e) => {
        const v = e.target.value.trim()
        if (required && !v) e.target.value = value
        else if (v !== value) onSave(v)
      }}
    />
  )
}
