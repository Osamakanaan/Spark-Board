import '@fontsource/inter-tight/400.css'
import '@fontsource/inter-tight/500.css'
import '@fontsource/inter-tight/600.css'
import '@fontsource/ibm-plex-sans-arabic/400.css'
import '@fontsource/ibm-plex-sans-arabic/500.css'
import '@fontsource/ibm-plex-sans-arabic/600.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import './styles.css'

try {
  const theme = localStorage.getItem('sb-theme')
  if (theme) document.documentElement.dataset.theme = theme
  const lang = localStorage.getItem('sb-lang')
  if (lang === 'en') {
    document.documentElement.lang = 'en'
    document.documentElement.dir = 'ltr'
  }
} catch {}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
