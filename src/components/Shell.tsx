import {
  CalendarDots,
  CaretRight,
  DownloadSimple,
  FolderSimple,
  GlobeSimple,
  House,
  List,
  MagnifyingGlass,
  Moon,
  PencilSimple,
  Plus,
  SealCheck,
  SignOut,
  SquaresFour,
  Sun,
  UsersThree,
  Wallet,
  type Icon,
} from '@phosphor-icons/react'
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { dueState } from '../../shared/dates'
import type { Lang } from '../../shared/types'
import { fmtLastSeen, isRecentlySeen } from '../lib/format'
import { anyLayerOpen, useIsPhone, useThumb } from '../lib/hooks'
import { canPromptInstall, isStandalone, onInstallChange, promptInstall } from '../lib/pwa'
import { getTheme, setTheme, shownTheme, type Theme } from '../lib/theme'
import { useStore } from '../store'
import { Seg } from './Seg'
import { Sheet } from './Sheet'
import { Avatar, everyone, Kbd, Spark, TONE } from './ui'

/** Where you are, as one of the main places. */
function useWhere() {
  const loc = useLocation()
  const params = new URLSearchParams(loc.search)
  const p = loc.pathname
  const on = p === '/tasks'
  const cat = on ? params.get('cat') : null
  const who = on ? params.get('who') : null
  const place = p === '/' ? 'overview' : on ? (cat ? 'cat' : who ? 'who' : params.get('view') === 'cal' ? 'calendar' : 'tasks') : p.split('/')[1]
  return { path: p, cat, who, place }
}

/** A task started from a category or a project belongs there. */
function useNewHere() {
  const s = useStore()
  const { cat, who, path } = useWhere()
  return () => s.openNewTask({ ...(cat ? { categoryId: cat } : {}), ...(who ? { assigneeIds: [who] } : {}), ...(path.startsWith('/projects/') ? { projectId: path.split('/')[2] } : {}) })
}

export const isMac = () => /Mac|iPhone|iPad/.test(navigator.platform)

export function LangSeg({ className }: { className?: string }) {
  const s = useStore()
  return (
    <Seg<Lang>
      className={className}
      label={s.t.language}
      value={s.lang}
      onChange={s.setLang}
      options={[
        { v: 'ar', label: 'عربي' },
        { v: 'en', label: 'English' },
      ]}
    />
  )
}

export function ThemeSeg({ className }: { className?: string }) {
  const { t } = useStore()
  const [theme, set] = useState<Theme>(getTheme)
  return (
    <Seg<Theme>
      className={className}
      label={t.theme}
      value={theme}
      onChange={(v) => {
        set(v)
        setTheme(v)
      }}
      options={(['auto', 'light', 'dark'] as Theme[]).map((v) => ({ v, label: t.themes[v] }))}
    />
  )
}

export function useInstall() {
  const [can, setCan] = useState(canPromptInstall)
  useEffect(() => onInstallChange(() => setCan(canPromptInstall())), [])
  return can && !isStandalone()
}

function Sidebar({ onSignOut }: { onSignOut: () => void }) {
  const s = useStore()
  const { t, tasks, today } = s
  const { place, cat, who, path } = useWhere()
  const scroll = useRef<HTMLDivElement>(null)
  const install = useInstall()
  const admin = s.me.role === 'admin'
  const [now, setNow] = useState(() => Date.now())
  const [theme, setShown] = useState(shownTheme)
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 60_000)
    return () => clearInterval(id)
  }, [])

  const open = tasks.filter((x) => x.status !== 'done')
  const late = open.filter((x) => dueState(x.due, false, today).kind === 'late')
  const cats = s.categories.filter((c) => c.active)
  const people = s.people.filter((p) => p.active)
  useThumb(scroll, '[aria-current="page"]', [place, cat, who, s.lang, cats.length, people.length, tasks.length])

  const cur = (on: boolean) => ({ 'aria-current': on ? ('page' as const) : undefined })
  const item = (to: string, on: boolean, Ico: Icon, label: string, end?: ReactNode) => (
    <Link className="sitem" to={to} title={label} {...cur(on)}>
      <Ico className="icon" weight="fill" />
      <span className="sitem-name">{label}</span>
      {end}
    </Link>
  )

  return (
    <aside className="side">
      <Link to="/" className="brand" title={t.brand}>
        <Spark />
        <span>{t.brand}</span>
      </Link>
      <button type="button" className="side-find" onClick={() => s.setPanel('search')} title={t.find}>
        <MagnifyingGlass className="icon" />
        <span>{t.find}</span>
        <Kbd>{isMac() ? '⌘K' : 'Ctrl K'}</Kbd>
      </button>
      <div className="side-scroll" ref={scroll}>
        <span className="thumb" />
        <nav className="sgroup" aria-label={t.brand}>
          {item('/', place === 'overview', House, t.overview, late.length > 0 && <span className="badge red tnum">{late.length}</span>)}
          {item('/tasks', place === 'tasks', SquaresFour, t.board, <span className="badge tnum">{open.length}</span>)}
          {item('/projects', path.startsWith('/projects'), FolderSimple, t.projects, <span className="badge ghost tnum">{s.projects.filter((p) => p.status === 'active').length}</span>)}
          {item('/tasks?view=cal', place === 'calendar', CalendarDots, t.calendar)}
          {item('/billing', place === 'billing', Wallet, t.billing)}
        </nav>

        <div className="sgroup">
          <div className="slabel">
            <span>{t.cats}</span>
            <button type="button" className="spin90" onClick={() => s.setCatEdit('new')} aria-label={t.addCat} title={t.addCat}>
              <Plus className="icon" weight="bold" />
            </button>
          </div>
          {cats.map((c) => {
            const n = open.filter((x) => x.categoryId === c.id).length
            const l = late.filter((x) => x.categoryId === c.id).length
            return (
              <div key={c.id} className="sitem-row">
                <Link className="sitem" to={`/tasks?cat=${c.id}`} title={c.name} {...cur(cat === c.id)}>
                  <span className="cdot" style={{ background: TONE[c.tone][2] }} />
                  <span className="sitem-name">{c.name}</span>
                  <span className={`badge tnum ${l ? 'red' : 'ghost'}`} title={l ? t.lateTasks(l) : undefined}>
                    {l || n}
                  </span>
                </Link>
                {admin && (
                  <button type="button" className="sitem-edit" aria-label={`${t.editCat}: ${c.name}`} title={t.editCat} onClick={() => s.setCatEdit(c)}>
                    <PencilSimple className="icon" />
                  </button>
                )}
              </div>
            )
          })}
        </div>

        <div className="sgroup">
          <div className="slabel">
            <span>{t.team}</span>
            <Link to="/team" aria-label={t.team} title={t.team}>
              <UsersThree className="icon" weight="bold" />
            </Link>
          </div>
          {people.map((p) => {
            const mine = open.filter((x) => everyone(x).includes(p.id))
            const l = mine.filter((x) => late.includes(x)).length
            return (
              <Link className="sitem member" key={p.id} to={`/tasks?who=${p.id}`} title={p.lastSeenAt !== undefined ? fmtLastSeen(s.lang, t, p.lastSeenAt, now) : p.name} {...cur(who === p.id)}>
                <Avatar id={p.id} size={36} online={isRecentlySeen(p.lastSeenAt, now)} />
                <span className="sitem-name">
                  <b>{p.name}</b>
                  <small className="tnum">
                    {mine.length ? t.nOpen(mine.length) : t.freeNow}
                    {l > 0 && <em> · {t.nLate(l)}</em>}
                  </small>
                </span>
              </Link>
            )
          })}
        </div>
      </div>

      <div className="side-foot">
        {install && (
          <button type="button" className="sbtn primary" onClick={() => promptInstall().catch(() => {})}>
            <DownloadSimple className="icon" weight="bold" />
            <span>{t.installApp}</span>
          </button>
        )}
        <Link className="side-me" to="/account" title={t.account} {...cur(place === 'account')}>
          <Avatar id={s.me.id} size={40} />
          <span className="sitem-name">
            <b>{s.me.name}</b>
            <small>{s.me.role === 'admin' ? t.admin : t.member}</small>
          </span>
          <CaretRight className="icon flip" weight="bold" />
        </Link>
        <div className="side-actions">
          <button type="button" className="sbtn" onClick={() => s.setLang(s.lang === 'ar' ? 'en' : 'ar')} lang={s.lang === 'ar' ? 'en' : 'ar'} title={t.language}>
            <GlobeSimple className="icon" />
            <span>{s.lang === 'ar' ? 'English' : 'عربي'}</span>
          </button>
          <button
            type="button"
            className="sbtn"
            onClick={() => {
              const next = theme === 'dark' ? 'light' : 'dark'
              setTheme(next)
              setShown(next)
            }}
            aria-label={`${t.theme}: ${theme === 'dark' ? t.themes.light : t.themes.dark}`}
            title={theme === 'dark' ? t.themes.light : t.themes.dark}
          >
            {theme === 'dark' ? <Sun className="icon" /> : <Moon className="icon" />}
          </button>
          <button type="button" className="sbtn" onClick={onSignOut} aria-label={t.signOut} title={t.signOut}>
            <SignOut className="icon flip" />
          </button>
        </div>
      </div>
    </aside>
  )
}

/** The phone's floating pill: the open page is the white one with its name. */
function BottomNav() {
  const s = useStore()
  const { t } = s
  const { path, place } = useWhere()
  const add = useNewHere()
  const late = s.tasks.some((x) => x.status !== 'done' && dueState(x.due, false, s.today).kind === 'late')
  const item = (to: string, on: boolean, Ico: Icon, label: string, dot = false) => (
    <Link to={to} aria-current={on ? 'page' : undefined} aria-label={label}>
      <Ico className="icon" weight="fill" />
      {dot && !on && <i />}
      <span>{label}</span>
    </Link>
  )
  return (
    <nav className="bnav" aria-label={t.brand}>
      {item('/', place === 'overview', House, t.overview, late)}
      {item('/tasks', path === '/tasks', SquaresFour, t.board)}
      {item('/projects', path.startsWith('/projects'), FolderSimple, t.projects)}
      <button type="button" onClick={() => s.setPanel('more')} aria-label={t.more} aria-current={['team', 'billing', 'account'].includes(place) ? 'page' : undefined}>
        <List className="icon" weight="bold" />
        <span>{t.more}</span>
      </button>
      <button type="button" className="plus" onClick={add} aria-label={t.newTask}>
        <Plus className="icon" weight="bold" />
      </button>
    </nav>
  )
}

/** Everything that does not fit in the phone's pill. */
export function MoreSheet({ onSignOut }: { onSignOut: () => void }) {
  const s = useStore()
  const { t } = s
  const nav = useNavigate()
  const install = useInstall()
  const go = (to: string) => () => {
    s.setPanel(null)
    nav(to)
  }
  const tile = (Ico: Icon, label: string, to: string, bg: string, fg: string) => (
    <button type="button" className="more-i" onClick={go(to)}>
      <span style={{ background: bg, color: fg }}>
        <Ico className="icon" weight="fill" />
      </span>
      {label}
    </button>
  )
  return (
    <Sheet
      label={t.more}
      onClose={() => s.setPanel(null)}
      head={
        <button type="button" className="more-me" onClick={go('/account')}>
          <Avatar id={s.me.id} size={46} />
          <span>
            <b>{s.me.name}</b>
            <small>{t.account}</small>
          </span>
        </button>
      }
    >
      <div className="more-g">
        {tile(CalendarDots, t.calendar, '/tasks?view=cal', 'var(--t-blue)', 'var(--t-blue-i)')}
        {tile(Wallet, t.billing, '/billing', 'var(--accent-soft)', 'var(--accent-ink)')}
        {tile(UsersThree, t.team, '/team', 'var(--t-violet)', 'var(--t-violet-i)')}
      </div>
      <div className="field">
        <span className="label">{t.cats}</span>
        <div className="chips">
          {s.categories
            .filter((c) => c.active)
            .map((c) => (
              <button key={c.id} type="button" className="chip" onClick={go(`/tasks?cat=${c.id}`)}>
                <i style={{ background: TONE[c.tone][2] }} />
                {c.name}
              </button>
            ))}
          <button
            type="button"
            className="chip"
            onClick={() => {
              s.setPanel(null)
              s.setCatEdit('new')
            }}
          >
            <Plus className="icon" weight="bold" />
            {t.addCat}
          </button>
        </div>
      </div>
      <div className="g2 keep">
        <div className="field">
          <span className="label">{t.language}</span>
          <LangSeg className="track" />
        </div>
        <div className="field">
          <span className="label">{t.theme}</span>
          <ThemeSeg className="track" />
        </div>
      </div>
      <div className="more-f">
        {install && (
          <button type="button" className="pillbtn dark" onClick={() => promptInstall().catch(() => {})}>
            <DownloadSimple className="icon" weight="bold" />
            {t.installApp}
          </button>
        )}
        <button type="button" className="pillbtn soft" onClick={onSignOut}>
          <SignOut className="icon flip" />
          {t.signOut}
        </button>
      </div>
    </Sheet>
  )
}

/** The top of a page: its name, what is beside it, and the main action. A phone adds search and your account, unless the page has its own buttons. */
export function PageHead({ title, beside, tabs, action }: { title: ReactNode; beside?: ReactNode; tabs?: ReactNode; action?: { label: string; run: () => void; /** Leave it to the plus in the phone's pill. */ inNav?: boolean } }) {
  const phone = useIsPhone()
  return (
    <>
      <header className="head a" style={{ '--i': 0 } as CSSProperties}>
        <h1>{title}</h1>
        {!phone && beside}
        {!phone && tabs}
        <span className="grow" />
        {action && !(phone && action.inNav) && (
          <button type="button" className={phone ? 'sqbtn accent' : 'pillbtn accent'} onClick={action.run} aria-label={action.label}>
            <Plus className="icon" weight="bold" />
            {!phone && action.label}
          </button>
        )}
        {phone && (beside || <HeadTools />)}
      </header>
      {phone && tabs && (
        <div className="head-tabs a" style={{ '--i': 1 } as CSSProperties}>
          {tabs}
        </div>
      )}
    </>
  )
}

export function HeadTools() {
  const s = useStore()
  return (
    <>
      <button type="button" className="sqbtn" onClick={() => s.setPanel('search')} aria-label={s.t.find}>
        <MagnifyingGlass className="icon" />
      </button>
      <Link to="/account" aria-label={s.t.account} className="head-me">
        <Avatar id={s.me.id} size={44} />
      </Link>
    </>
  )
}

function Toast() {
  const { toastMsg } = useStore()
  const [on, setOn] = useState(false)
  useEffect(() => {
    if (!toastMsg) return
    setOn(false)
    const a = requestAnimationFrame(() => requestAnimationFrame(() => setOn(true)))
    const b = setTimeout(() => setOn(false), toastMsg.action ? 5000 : 2600)
    return () => {
      cancelAnimationFrame(a)
      clearTimeout(b)
    }
  }, [toastMsg])
  return (
    <div className={`toast ${on ? 'on' : ''}`} role="status" aria-live="polite">
      <SealCheck className="icon" weight="fill" />
      <span>{toastMsg?.text}</span>
      {toastMsg?.action && (
        <button
          type="button"
          tabIndex={on ? 0 : -1}
          onClick={() => {
            setOn(false)
            toastMsg.action!.run()
          }}
        >
          {toastMsg.action.label}
        </button>
      )}
    </div>
  )
}

const typing = (el: EventTarget | null) => el instanceof HTMLElement && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))
const PLACES = ['/', '/tasks', '/projects', '/tasks?view=cal', '/billing', '/team']

export function Shell({ children, overlays, onSignOut }: { children: ReactNode; overlays: ReactNode; onSignOut: () => void }) {
  const s = useStore()
  const phone = useIsPhone()
  const nav = useNavigate()
  const loc = useLocation()
  const add = useNewHere()
  const live = useRef({ s, add })
  live.current = { s, add }

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [loc.pathname])

  // Keys go by place on the keyboard, not by letter, so they work on an Arabic layout too.
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.code === 'KeyK') {
        e.preventDefault()
        live.current.s.setPanel('search')
        return
      }
      if (e.ctrlKey || e.metaKey || e.altKey || typing(e.target) || anyLayerOpen()) return
      if (e.code === 'KeyN') {
        e.preventDefault()
        live.current.add()
      } else if (e.code === 'Slash') {
        e.preventDefault()
        const filter = document.querySelector<HTMLInputElement>('[data-filter]')
        if (filter) filter.focus()
        else live.current.s.setPanel('search')
      } else if (/^Digit[1-6]$/.test(e.code)) nav(PLACES[Number(e.code[5]) - 1])
    }
    document.addEventListener('keydown', key)
    return () => document.removeEventListener('keydown', key)
  }, [nav])

  return (
    <>
      <div className="shell">
        <div className="app">
          {!phone && <Sidebar onSignOut={onSignOut} />}
          <main className="main">{children}</main>
        </div>
      </div>
      {phone && <BottomNav />}
      {overlays}
      <Toast />
    </>
  )
}
