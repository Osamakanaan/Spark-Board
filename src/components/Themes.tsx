import { CheckCircle, Palette } from '@phosphor-icons/react'
import { useEffect, useRef } from 'react'
import { LOOKS, setLook, setTheme, useTheme, type Theme } from '../lib/theme'
import { useStore } from '../store'
import { usePopover } from './Pickers'
import { Seg } from './Seg'
import { Spark } from './ui'

/** Light, dark, or as the device is. */
export function ThemeSeg({ className }: { className?: string }) {
  const { t } = useStore()
  const { theme } = useTheme()
  return (
    <Seg<Theme> className={className} label={t.lightDark} value={theme} onChange={setTheme} options={(['auto', 'light', 'dark'] as Theme[]).map((v) => ({ v, label: t.themes[v] }))} />
  )
}

/** Every theme as a small drawing of the board in its own colours. `strip`: one row that scrolls sideways. */
export function Looks({ strip }: { strip?: boolean }) {
  const { t } = useStore()
  const { look, dark } = useTheme()
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (strip) box.current?.querySelector('[aria-pressed="true"]')?.scrollIntoView({ block: 'nearest', inline: 'center' })
  }, [strip])
  return (
    <div className={`looks ${strip ? 'strip noscroll' : ''}`} ref={box} role="group" aria-label={t.theme}>
      {LOOKS.map((v) => (
        <button key={v} type="button" className="look" aria-pressed={v === look} onClick={(e) => v !== look && setLook(v, e.currentTarget.firstElementChild!)}>
          <span className="mini" data-look={v} data-theme={dark ? 'dark' : 'light'} aria-hidden="true">
            <span className="m-side">
              <Spark />
              <i />
              <i />
              <i />
              <i />
            </span>
            <span className="m-main">
              <span className="m-top">
                <b />
                <em />
              </span>
              <span className="m-hero m-side">
                <b />
                <em />
                <span>
                  <i />
                  <i />
                  <i />
                  <i />
                </span>
              </span>
              <span className="m-tiles">
                {[0, 1, 2].map((k) => (
                  <span key={k}>
                    <b />
                    <em />
                  </span>
                ))}
              </span>
            </span>
          </span>
          <span className="look-n">
            {t.looks[v]}
            <CheckCircle className="icon" weight="fill" />
          </span>
        </button>
      ))}
    </div>
  )
}

/** The sidebar's button: try the themes on whatever is on screen. */
export function ThemeButton() {
  const { t } = useStore()
  const { open, setOpen, btn, render } = usePopover()
  return (
    <>
      <button type="button" className="sbtn" ref={btn} aria-haspopup="dialog" aria-expanded={open} aria-label={t.theme} title={t.theme} onClick={() => setOpen(!open)}>
        <Palette className="icon" />
      </button>
      {render(
        <>
          <Looks />
          <ThemeSeg className="track" />
        </>,
        'dialog',
        'pad pop-looks',
      )}
    </>
  )
}
