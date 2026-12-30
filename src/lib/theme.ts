export type Theme = 'auto' | 'light' | 'dark'

const KEY = 'sb-theme'
const system = () => (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')

export function getTheme(): Theme {
  try {
    const v = localStorage.getItem(KEY)
    if (v === 'light' || v === 'dark') return v
  } catch {}
  return 'auto'
}

/** What is on screen now. */
export const shownTheme = (): 'light' | 'dark' => (document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light')

/** index.html does the same before the first paint. */
export function applyTheme(theme: Theme = getTheme()) {
  const now = theme === 'auto' ? system() : theme
  document.documentElement.dataset.theme = now
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', now === 'dark' ? '#131316' : '#f5f5f6')
}

export function setTheme(theme: Theme) {
  try {
    if (theme === 'auto') localStorage.removeItem(KEY)
    else localStorage.setItem(KEY, theme)
  } catch {}
  const root = document.documentElement
  root.classList.add('theming')
  applyTheme(theme)
  setTimeout(() => root.classList.remove('theming'), 350)
}

export function watchSystemTheme() {
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => getTheme() === 'auto' && applyTheme('auto'))
}
