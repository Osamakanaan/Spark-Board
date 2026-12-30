import {
  CalendarBlank,
  CaretLeft,
  CaretUpDown,
  CaretRight,
  DotsThree,
  DownloadSimple,
  FolderSimple,
  House,
  MagnifyingGlass,
  Plus,
  Receipt,
  SignOut,
  SquaresFour,
  UserCircle,
  UsersThree,
  type Icon,
} from '@phosphor-icons/react'
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { dueState } from '../../shared/dates'
import type { Lang } from '../../shared/types'
import { isRecentlySeen } from '../lib/format'
import { anyLayerOpen, useIsPhone, useThumb } from '../lib/hooks'
import { canPromptInstall, isStandalone, onInstallChange, promptInstall } from '../lib/pwa'
import { getTheme, setTheme, type Theme } from '../lib/theme'
import { useStore } from '../store'
import { usePopover } from './Pickers'
import { Seg } from './Seg'
import { Sheet } from './Sheet'
import { Avatar, Kbd, Spark, TONE } from './ui'

/** Where you are, as one of the main places. */
function useWhere() {
  const loc = useLocation()
  const params = new URLSearchParams(loc.search)
  const p = loc.pathname
  const cat = p === '/tasks' ? params.get('cat') : null
  const cal = p === '/tasks' && !cat && params.get('view') === 'cal'
  return { path: p, cat, place: p === '/' ? 'today' : cal ? 'calendar' : cat ? 'cat' : p.startsWith('/projects') ? 'projects' : p.slice(1) }
}

function useCounts() {
  const { tasks, projects, today } = useStore()
  const open = tasks.filter((x) => x.status !== 'done')
  const late = open.filter((x) => dueState(x.due, false, today).kind === 'late')
  return { open, late, active: projects.filter((p) => p.status === 'active').length }
}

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

function AccountMenu({ onSignOut }: { onSignOut: () => void }) {
  const s = useStore()
  const { t } = s
  const { open, setOpen, btn, close, render } = usePopover()
  const install = useInstall()
  return (
    <>
      <button type="button" ref={btn} className="me" aria-haspopup="dialog" aria-expanded={open} title={s.me.name} onClick={() => setOpen(!open)}>
        <Avatar id={s.me.id} size={38} />
        <span>
          <b>{s.me.name}</b>
          <small>{s.me.role === 'admin' ? t.admin : t.member}</small>
        </span>
        <CaretUpDown className="icon" weight="bold" />
      </button>
      {render(
        <div className="acct">
          <Link className="opt" to="/account" onClick={() => close(false)}>
            <UserCircle className="icon" />
            <span>{t.account}</span>
          </Link>
          <div className="acct-f">
            <span>{t.language}</span>
            <LangSeg className="wide" />
          </div>
          <div className="acct-f">
            <span>{t.theme}</span>
            <ThemeSeg className="wide" />
          </div>
          {install && (
            <button type="button" className="opt" onClick={() => promptInstall().catch(() => {})}>
              <DownloadSimple className="icon" />
              <span>{t.installApp}</span>
            </button>
          )}
          <button type="button" className="opt" onClick={onSignOut}>
            <SignOut className="icon flip" />
            <span>{t.signOut}</span>
          </button>
        </div>,
        'dialog',
        'pad',
      )}
    </>
  )
}

function Sidebar({ onSignOut }: { onSignOut: () => void }) {
  const s = useStore()
  const { t } = s
  const { cat, place, path } = useWhere()
  const { open, late, active } = useCounts()
  const nav = useRef<HTMLElement>(null)
  const cats = s.categories.filter((c) => c.active)
  useThumb(nav, '[aria-current="page"]', [place, cat, s.lang, cats.length, s.tasks.length])
  const here = s.people.filter((p) => p.active && p.id !== s.me.id && isRecentlySeen(p.lastSeenAt))

  const item = (to: string, id: string, Ico: Icon, label: string, end?: ReactNode) => (
    <Link key={id} to={to} className="nav-i" aria-current={place === id ? 'page' : undefined} title={label}>
      <Ico className="icon" weight={place === id ? 'fill' : 'regular'} />
      <span>{label}</span>
      {end}
    </Link>
  )
  return (
    <aside className="side">
      <Link to="/" className="brand" aria-label={t.brand}>
        <Spark />
        <span>{t.brand}</span>
      </Link>
      <button type="button" className="btn primary new" onClick={() => s.openNewTask(cat ? { categoryId: cat } : path.startsWith('/projects/') ? { projectId: path.split('/')[2] } : {})} title={t.newTask}>
        <Plus className="icon" weight="bold" />
        <span>{t.newTask}</span>
        <Kbd>N</Kbd>
      </button>
      <nav className="nav noscroll" ref={nav} aria-label={t.brand}>
        <span className="thumb" />
        {item('/', 'today', House, t.today, late.length > 0 && <b className="badge late tnum">{late.length}</b>)}
        {item('/tasks', 'tasks', SquaresFour, t.board, <b className="badge tnum">{open.length}</b>)}
        {item('/projects', 'projects', FolderSimple, t.projects, <b className="badge tnum">{active}</b>)}
        {item('/tasks?view=cal', 'calendar', CalendarBlank, t.calendar)}
        {item(
          '/team',
          'team',
          UsersThree,
          t.team,
          here.length > 0 && (
            <span className="here" title={t.seenNow}>
              {here.slice(0, 3).map((p) => (
                <Avatar key={p.id} id={p.id} size={24} online />
              ))}
            </span>
          ),
        )}
        {item('/billing', 'billing', Receipt, t.billing)}
        <div className="nav-l">
          {t.cats}
          <button type="button" onClick={() => s.setCatEdit('new')} aria-label={t.addCat} title={t.addCat}>
            <Plus className="icon" weight="bold" />
          </button>
        </div>
        {cats.map((c) => {
          const n = open.filter((x) => x.categoryId === c.id).length
          const l = late.filter((x) => x.categoryId === c.id).length
          return (
            <Link key={c.id} to={`/tasks?cat=${c.id}`} className="nav-i cat-i" aria-current={cat === c.id ? 'page' : undefined} title={c.name}>
              <i style={{ background: TONE[c.tone][2] }} />
              <span>{c.name}</span>
              <b className={`badge tnum ${l ? 'late' : ''}`} title={l ? t.lateTasks(l) : undefined}>
                {l || n}
              </b>
            </Link>
          )
        })}
      </nav>
      <AccountMenu onSignOut={onSignOut} />
    </aside>
  )
}

function TabBar() {
  const s = useStore()
  const { t } = s
  const { place, cat, path } = useWhere()
  const { late } = useCounts()
  const tab = (to: string, on: boolean, Ico: Icon, label: string, n = 0) => (
    <Link to={to} aria-current={on ? 'page' : undefined}>
      <span>
        <Ico className="icon" weight={on ? 'fill' : 'regular'} />
        {n > 0 && <b className="tnum">{n}</b>}
      </span>
      {label}
    </Link>
  )
  return (
    <nav className="tabs" aria-label={t.brand}>
      {tab('/', place === 'today', House, t.today, late.length)}
      {tab('/tasks', path === '/tasks', SquaresFour, t.board)}
      <button type="button" className="plus" onClick={() => s.openNewTask(cat ? { categoryId: cat } : path.startsWith('/projects/') ? { projectId: path.split('/')[2] } : {})} aria-label={t.newTask}>
        <Plus className="icon" weight="bold" />
      </button>
      {tab('/projects', place === 'projects', FolderSimple, t.projects)}
      <button type="button" onClick={() => s.setPanel('more')} aria-current={['team', 'billing', 'account'].includes(place) ? 'page' : undefined}>
        <span>
          <DotsThree className="icon" weight="bold" />
        </span>
        {t.more}
      </button>
    </nav>
  )
}

/** Everything that does not fit in the phone's tab bar. */
export function MoreSheet({ onSignOut }: { onSignOut: () => void }) {
  const s = useStore()
  const { t } = s
  const nav = useNavigate()
  const install = useInstall()
  const go = (to: string) => () => {
    s.setPanel(null)
    nav(to)
  }
  const item = (Ico: Icon, label: string, run: () => void, chevron = true) => (
    <button type="button" className="opt lg" onClick={run}>
      <Ico className="icon" />
      <span>{label}</span>
      {chevron && <CaretRight className="icon flip end" />}
    </button>
  )
  return (
    <Sheet
      label={t.more}
      onClose={() => s.setPanel(null)}
      head={
        <button type="button" className="me light" onClick={go('/account')}>
          <Avatar id={s.me.id} size={44} />
          <span>
            <b>{s.me.name}</b>
            <small>{t.account}</small>
          </span>
        </button>
      }
    >
      <div className="opts">
        {item(CalendarBlank, t.calendar, go('/tasks?view=cal'))}
        {item(UsersThree, t.team, go('/team'))}
        {item(Receipt, t.billing, go('/billing'))}
      </div>
      <div className="field">
        <span className="label">{t.cats}</span>
        <div className="chips wrap">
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
      <div className="field">
        <span className="label">{t.language}</span>
        <LangSeg className="wide" />
      </div>
      <div className="field">
        <span className="label">{t.theme}</span>
        <ThemeSeg className="wide" />
      </div>
      <div className="opts">
        {install && item(DownloadSimple, t.installApp, () => promptInstall().catch(() => {}), false)}
        <button type="button" className="opt lg" onClick={onSignOut}>
          <SignOut className="icon flip" />
          <span>{t.signOut}</span>
        </button>
      </div>
    </Sheet>
  )
}

/** The top of every page: its name, what is beside it, and on a phone search and your account. */
export function PageHead({ title, back, sub, count, beside, children, className = '' }: { title: ReactNode; back?: { to: string; label: string }; sub?: ReactNode; count?: number; beside?: ReactNode; children?: ReactNode; className?: string }) {
  const s = useStore()
  const { t } = s
  const phone = useIsPhone()
  return (
    <header className={`ph a ${className}`} style={{ '--i': 0 } as CSSProperties}>
      {back && (
        <Link className="back" to={back.to}>
          <CaretLeft className="icon flip" weight="bold" />
          {back.label}
        </Link>
      )}
      <div className="ph-t">
        <h1>
          {title}
          {count !== undefined && <span className="tnum">{count}</span>}
        </h1>
        {sub && <p>{sub}</p>}
      </div>
      {beside}
      <span className="grow" />
      {phone ? (
        <button type="button" className="ico filled" onClick={() => s.setPanel('search')} aria-label={t.find}>
          <MagnifyingGlass className="icon" />
        </button>
      ) : (
        <button type="button" className="btn soft findbtn" onClick={() => s.setPanel('search')} title={t.find}>
          <MagnifyingGlass className="icon" />
          <span>{t.find}</span>
          <Kbd>{/Mac|iPhone|iPad/.test(navigator.platform) ? '⌘K' : 'Ctrl K'}</Kbd>
        </button>
      )}
      {children}
    </header>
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
      <Spark />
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
const PLACES = ['/', '/tasks', '/projects', '/tasks?view=cal', '/team', '/billing']

export function Shell({ children, overlays, onSignOut }: { children: ReactNode; overlays: ReactNode; onSignOut: () => void }) {
  const s = useStore()
  const phone = useIsPhone()
  const nav = useNavigate()
  const loc = useLocation()
  const store = useRef(s)
  store.current = s

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [loc.pathname])

  // Keys work on an Arabic layout too: they go by place on the keyboard, not by letter.
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.code === 'KeyK') {
        e.preventDefault()
        store.current.setPanel('search')
        return
      }
      if (e.ctrlKey || e.metaKey || e.altKey || typing(e.target) || anyLayerOpen()) return
      if (e.code === 'KeyN') {
        e.preventDefault()
        store.current.openNewTask()
      } else if (e.code === 'Slash') {
        e.preventDefault()
        const filter = document.querySelector<HTMLInputElement>('[data-filter]')
        if (filter) filter.focus()
        else store.current.setPanel('search')
      } else if (/^Digit[1-6]$/.test(e.code)) nav(PLACES[Number(e.code[5]) - 1])
    }
    document.addEventListener('keydown', key)
    return () => document.removeEventListener('keydown', key)
  }, [nav])

  return (
    <>
      <div className="app">
        {!phone && <Sidebar onSignOut={onSignOut} />}
        <main className="main">{children}</main>
      </div>
      {phone && <TabBar />}
      {overlays}
      <Toast />
    </>
  )
}

