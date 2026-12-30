import '@fontsource/inter-tight/400.css'
import '@fontsource/inter-tight/500.css'
import '@fontsource/inter-tight/600.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { initPwa } from './lib/pwa'
import { applyTheme, watchSystemTheme } from './lib/theme'
import './styles.css'

/** The room a thin scrollbar takes in this browser (none where it floats), for boxes that must stay lined up. */
const probe = document.createElement('div')
probe.style.cssText = 'position:absolute;visibility:hidden;overflow:auto;scrollbar-gutter:stable;width:60px;height:60px'
document.body.append(probe)
document.documentElement.style.setProperty('--sb', `${probe.offsetWidth - probe.clientWidth}px`)
probe.remove()

initPwa()
applyTheme()
watchSystemTheme()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
