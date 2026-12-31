import { useSyncExternalStore } from 'react'
import { reducedMotion } from './hooks'

/** Light or dark, or whatever the device uses. */
export type Theme = 'auto' | 'light' | 'dark'
/** The themes, in the order the picker shows them. Their colours are in themes.css, their names in i18n.ts. */
export const LOOKS = ['spark', 'classic', 'ink', 'sea', 'fairuz', 'olive', 'berry', 'violet'] as const
export type Look = (typeof LOOKS)[number]

/** Both choices stay in this browser. index.html reads them too, before the first paint. */
const THEME = 'sb-theme'
const LOOK = 'sb-look'
const read = (key: string) => {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}
const write = (key: string, v: string | null) => {
  try {
    if (v === null) localStorage.removeItem(key)
    else localStorage.setItem(key, v)
  } catch {}
}

const media = matchMedia('(prefers-color-scheme: dark)')
// Kept here as well: a browser that saves nothing still shows what was picked, until the page is closed.
let theme: Theme = (['light', 'dark'] as const).find((x) => x === read(THEME)) ?? 'auto'
let look: Look = LOOKS.find((x) => x === read(LOOK)) ?? LOOKS[0]

type Shown = { theme: Theme; look: Look; dark: boolean }
const now = (): Shown => ({ theme, look, dark: theme === 'auto' ? media.matches : theme === 'dark' })
let shown = now()
const listeners = new Set<() => void>()

export function applyTheme() {
  shown = now()
  const root = document.documentElement
  root.dataset.look = shown.look
  root.dataset.theme = shown.dark ? 'dark' : 'light'
  // The phone's own bar takes the colour of the page under it.
  const color = getComputedStyle(root).getPropertyValue('--frame').trim()
  if (color) document.querySelector('meta[name="theme-color"]')?.setAttribute('content', color)
  listeners.forEach((f) => f())
}

/** What is chosen and what is on screen, kept up to date. */
export const useTheme = () =>
  useSyncExternalStore(
    (f) => {
      listeners.add(f)
      return () => listeners.delete(f)
    },
    () => shown,
  )

/** The new look opens as a circle from where it was chosen; where that is not possible it fades in. */
function change(from?: Element) {
  const root = document.documentElement
  const doc = document as Document & { startViewTransition?: (f: () => void) => { ready: Promise<void>; finished: Promise<void> } }
  const box = from?.getBoundingClientRect()
  if (!box || !doc.startViewTransition || reducedMotion()) {
    root.classList.add('theming')
    applyTheme()
    setTimeout(() => root.classList.remove('theming'), 350)
    return
  }
  const x = box.left + box.width / 2
  const y = box.top + box.height / 2
  const r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))
  root.classList.add('opening')
  const t = doc.startViewTransition(applyTheme)
  t.ready
    .then(() => {
      root.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`] },
        { duration: 460, easing: 'cubic-bezier(.4,.1,.3,1)', pseudoElement: '::view-transition-new(root)' },
      )
    })
    .catch(() => {})
  t.finished.catch(() => {}).then(() => root.classList.remove('opening'))
}

export function setTheme(v: Theme, from?: Element) {
  theme = v
  write(THEME, v === 'auto' ? null : v)
  change(from)
}

export function setLook(v: Look, from?: Element) {
  look = v
  write(LOOK, v === LOOKS[0] ? null : v)
  change(from)
}

export function watchSystemTheme() {
  media.addEventListener('change', () => shown.theme === 'auto' && change())
}
