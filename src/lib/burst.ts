import { reducedMotion } from './hooks'

/** Twelve rays fly out of the point where something got finished. */
export function burst(x: number, y: number) {
  if (reducedMotion()) return
  const el = document.createElement('div')
  el.className = 'burst'
  el.style.left = `${x}px`
  el.style.top = `${y}px`
  for (let i = 0; i < 12; i++) {
    const ray = document.createElement('i')
    ray.style.setProperty('--a', `${i * 30}deg`)
    el.append(ray)
  }
  document.body.append(el)
  setTimeout(() => el.remove(), 800)
}

export function burstFrom(el: Element | null | undefined) {
  if (!el) return
  const r = el.getBoundingClientRect()
  burst(r.left + r.width / 2, r.top + r.height / 2)
}
