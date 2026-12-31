import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react'

function useMedia(q: string) {
  const [on, setOn] = useState(() => matchMedia(q).matches)
  useEffect(() => {
    const m = matchMedia(q)
    const f = () => setOn(m.matches)
    f()
    m.addEventListener('change', f)
    return () => m.removeEventListener('change', f)
  }, [q])
  return on
}
/** Phones get their own layouts, not the desktop one squeezed. */
export const useIsPhone = () => useMedia('(max-width: 767px)')

export const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/** Overlays close one at a time, the newest first. */
const layers: (() => void)[] = []
if (typeof document !== 'undefined')
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || e.defaultPrevented || !layers.length) return
    e.preventDefault()
    layers[layers.length - 1]()
  })
export const anyLayerOpen = () => layers.length > 0
export function useLayer(on: boolean, close: () => void) {
  const fn = useRef(close)
  fn.current = close
  useEffect(() => {
    if (!on) return
    const f = () => fn.current()
    layers.push(f)
    return () => {
      const i = layers.lastIndexOf(f)
      if (i >= 0) layers.splice(i, 1)
    }
  }, [on])
}

/** Keeps something on screen while it animates out. */
export function usePresence(open: boolean, ms = 240) {
  const [shown, setShown] = useState(open)
  useEffect(() => {
    if (open) {
      setShown(true)
      return
    }
    const h = setTimeout(() => setShown(false), reducedMotion() ? 0 : ms)
    return () => clearTimeout(h)
  }, [open, ms])
  return { shown: shown || open, leaving: shown && !open }
}

/** Slides `.thumb` inside the box to whichever child matches the selector. */
export function useThumb(ref: RefObject<HTMLElement>, selector: string, deps: unknown[]) {
  const was = useRef(false)
  useLayoutEffect(() => {
    const box = ref.current
    const thumb = box?.querySelector<HTMLElement>(':scope > .thumb')
    if (!box || !thumb) return
    const place = (move: boolean) => {
      const el = box.querySelector<HTMLElement>(selector)
      if (!el) {
        thumb.style.opacity = '0'
        was.current = false
        return
      }
      if (!move || !was.current) thumb.style.transition = 'none'
      thumb.style.opacity = '1'
      thumb.style.width = `${el.offsetWidth}px`
      thumb.style.height = `${el.offsetHeight}px`
      // In Arabic the scrollbar is on the left: offsetLeft counts it, the thumb's own zero does not.
      thumb.style.transform = `translate(${el.offsetLeft - box.clientLeft}px,${el.offsetTop - box.clientTop}px)`
      void thumb.offsetWidth
      thumb.style.transition = ''
      was.current = true
    }
    place(true)
    const ro = new ResizeObserver(() => place(false))
    ro.observe(box)
    return () => ro.disconnect()
  }, deps) // eslint-disable-line react-hooks/exhaustive-deps
}

export function useWidth(ref: RefObject<HTMLElement>, first = 0) {
  const [w, setW] = useState(first)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    setW(el.clientWidth)
    const ro = new ResizeObserver(() => setW(el.clientWidth))
    ro.observe(el)
    return () => ro.disconnect()
  }, [ref])
  return w
}

/** A choice the browser remembers. */
export function useSaved<T extends string>(key: string, first: T, allowed: readonly T[]) {
  const [v, setV] = useState<T>(() => {
    try {
      const x = localStorage.getItem(key) as T | null
      if (x && allowed.includes(x)) return x
    } catch {}
    return first
  })
  const set = (x: T) => {
    setV(x)
    try {
      localStorage.setItem(key, x)
    } catch {}
  }
  return [v, set] as const
}
