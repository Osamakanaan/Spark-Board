import {
  Bell,
  CalendarDots,
  DownloadSimple,
  FolderSimple,
  GlobeSimple,
  House,
  List,
  Moon,
  PencilSimple,
  Plus,
  SealCheck,
  SignOut,
  SquaresFour,
  Trash,
  UsersThree,
  Wallet,
} from '@phosphor-icons/react'
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { dueState } from '../../shared/dates'
import { TONES, type Category, type Tone } from '../../shared/types'
import { api, errCode } from '../lib/api'
import { fmtDateTime, fmtLastSeen, isRecentlySeen } from '../lib/format'
import { canPromptInstall, isStandalone, onInstallChange, promptInstall } from '../lib/pwa'
import { useStore } from '../store'
import { Avatar, Spark, TONE } from './ui'

const MenuCtx = createContext<() => void>(() => {})

export function MenuButton() {
  const open = useContext(MenuCtx)
  const { t } = useStore()
  return (
    <button className="pillbtn menu-btn" onClick={open} aria-label={t.menu}>
      <List className="icon" />
    </button>
  )
}

export function toggleTheme() {
  const r = document.documentElement
  const cur = r.dataset.theme || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
  r.dataset.theme = cur === 'dark' ? 'light' : 'dark'
  try {
    localStorage.setItem('sb-theme', r.dataset.theme)
  } catch {}
}

function Sidebar({ open, onClose, onSignOut }: { open: boolean; onClose: () => void; onSignOut: () => void }) {
  const s = useStore()
  const { t, tasks, today } = s
  const loc = useLocation()
  const params = new URLSearchParams(loc.search)
  const openTasks = tasks.filter((x) => x.status !== 'done')
  const lateTasks = openTasks.filter((x) => dueState(x.due, false, today).kind === 'late')
  const [adding, setAdding] = useState(false)
  const [tone, setTone] = useState<Tone>('violet')
  const nameRef = useRef<HTMLInputElement>(null)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editName, setEditName] = useState('')
  const [editTone, setEditTone] = useState<Tone>('grey')
  const [confirmDel, setConfirmDel] = useState(false)
  const [catBusy, setCatBusy] = useState(false)
  const editRef = useRef<HTMLInputElement>(null)
  const nav = useNavigate()
  const admin = s.me.role === 'admin'
  const [canInstall, setCanInstall] = useState(canPromptInstall)
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => onInstallChange(() => setCanInstall(canPromptInstall())), [])
  useEffect(() => {
    if (!admin) return
    const id = setInterval(() => setNow(Date.now()), 60_000)
    return () => clearInterval(id)
  }, [admin])

  useEffect(() => {
    if (adding) setTimeout(() => nameRef.current?.focus(), 0)
  }, [adding])

  useEffect(() => {
    if (editingId) setTimeout(() => editRef.current?.focus(), 0)
  }, [editingId])

  const path = loc.pathname
  const isTasks = path === '/tasks'
  const cur = (on: boolean) => ({ 'aria-current': on ? ('true' as const) : undefined })

  const addCategory = async (e: React.FormEvent) => {
    e.preventDefault()
    const name = nameRef.current?.value.trim()
    if (!name) return
    try {
      const r = await api<{ category: Category }>('/categories', { body: { name, tone } })
      s.setBoot((b) => ({ ...b, categories: [...b.categories, r.category] }))
      setAdding(false)
      s.toast(t.tCat)
      nav(`/tasks?cat=${r.category.id}`)
      onClose()
    } catch (err) {
      s.toast(t.errors[errCode(err)])
    }
  }

  const startEditCat = (c: Category) => {
    setAdding(false)
    setEditingId(c.id)
    setEditName(c.name)
    setEditTone(c.tone)
    setConfirmDel(false)
  }

  const saveCategory = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editingId || catBusy) return
    const name = editName.trim()
    if (!name) return
    setCatBusy(true)
    try {
      const r = await api<{ category: Category }>(`/categories/${editingId}`, { method: 'PATCH', body: { name, tone: editTone } })
      s.setBoot((b) => ({ ...b, categories: b.categories.map((x) => (x.id === r.category.id ? r.category : x)) }))
      setEditingId(null)
      s.toast(t.tSaved)
    } catch (err) {
      s.toast(t.errors[errCode(err)])
    } finally {
      setCatBusy(false)
    }
  }

  const deleteCategory = async (id: string) => {
    if (catBusy) return
    setCatBusy(true)
    try {
      const r = await api<{ deleted: string; reassignedTo: string | null }>(`/categories/${id}`, { method: 'DELETE' })
      s.removeCategory(id, r.reassignedTo)
      setEditingId(null)
      setConfirmDel(false)
      s.toast(t.tCatDeleted)
      if (isTasks && params.get('cat') === id) nav('/tasks')
    } catch (err) {
      s.toast(t.errors[errCode(err)])
    } finally {
      setCatBusy(false)
    }
  }

  const activeCats = s.categories.filter((c) => c.active)

  const activeProjects = s.projects.filter((p) => p.status === 'active').sort((a, b) => a.due.localeCompare(b.due))

  return (
    <aside className={`side ${open ? 'on' : ''}`} onClick={(e) => (e.target as HTMLElement).closest('a') && onClose()}>
      <div className="brand">
        <Spark />
        <span>{t.brand}</span>
      </div>
      <div className="side-scroll">
        <div className="sgroup">
          <div className="slabel">{t.menu}</div>
          <Link className="sitem" to="/" {...cur(path === '/')}>
            <House className="icon" weight="fill" />
            <span>{t.overview}</span>
            {lateTasks.length > 0 && <span className="badge red tnum">{lateTasks.length}</span>}
          </Link>
          <Link className="sitem" to="/tasks" {...cur(isTasks && !params.get('cat') && params.get('view') !== 'cal')}>
            <SquaresFour className="icon" weight="fill" />
            <span>{t.board}</span>
            <span className="badge tnum">{openTasks.length}</span>
          </Link>
          <Link className="sitem" to="/projects" {...cur(path.startsWith('/projects'))}>
            <FolderSimple className="icon" weight="fill" />
            <span>{t.projects}</span>
            <span className="badge ghost tnum">{activeProjects.length}</span>
          </Link>
          <Link className="sitem" to="/tasks?view=cal" {...cur(isTasks && params.get('view') === 'cal' && !params.get('cat'))}>
            <CalendarDots className="icon" weight="fill" />
            <span>{t.calendar}</span>
          </Link>
          <Link className="sitem" to="/billing" {...cur(path === '/billing')}>
            <Wallet className="icon" weight="fill" />
            <span>{t.billing}</span>
          </Link>
        </div>

        <div className="sgroup">
          <div className="slabel">
            {t.cats}
            <button
              onClick={() => {
                setEditingId(null)
                setAdding(!adding)
              }}
              aria-label={t.addCat}
              aria-expanded={adding}
            >
              <Plus className="icon" weight="bold" />
            </button>
          </div>
          {activeCats.map((c) => {
            if (admin && editingId === c.id) {
              const usedCount = tasks.filter((x) => x.categoryId === c.id).length
              const fallback = activeCats.find((x) => x.id !== c.id)
              return (
                <form key={c.id} className="add-cat" onSubmit={saveCategory}>
                  <input
                    ref={editRef}
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    placeholder={t.catName}
                    aria-label={t.catName}
                    autoComplete="off"
                    maxLength={60}
                  />
                  <div className="swatches">
                    {TONES.map((k) => (
                      <button
                        key={k}
                        type="button"
                        style={{ background: TONE[k][2] }}
                        aria-pressed={editTone === k}
                        aria-label={k}
                        onClick={() => setEditTone(k)}
                      />
                    ))}
                  </div>
                  {confirmDel ? (
                    <>
                      {usedCount > 0 && fallback && <div className="add-cat-warn">{t.deleteCatWarn(usedCount, fallback.name)}</div>}
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button className="sbtn danger" type="button" disabled={catBusy} onClick={() => deleteCategory(c.id)}>
                          <Trash className="icon" />
                          {t.confirmDel}
                        </button>
                        <button className="sbtn" type="button" disabled={catBusy} onClick={() => setConfirmDel(false)}>
                          {t.cancel}
                        </button>
                      </div>
                    </>
                  ) : (
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button className="sbtn primary" type="submit" disabled={catBusy || !editName.trim()}>
                        {t.save}
                      </button>
                      <button className="sbtn" type="button" disabled={catBusy} onClick={() => setEditingId(null)}>
                        {t.cancel}
                      </button>
                      {activeCats.length > 1 && (
                        <button
                          className="sbtn danger"
                          type="button"
                          style={{ marginInlineStart: 'auto', padding: '0 10px' }}
                          disabled={catBusy}
                          aria-label={t.del}
                          title={t.del}
                          onClick={() => setConfirmDel(true)}
                        >
                          <Trash className="icon" />
                        </button>
                      )}
                    </div>
                  )}
                </form>
              )
            }
            const n = openTasks.filter((x) => x.categoryId === c.id).length
            const late = lateTasks.filter((x) => x.categoryId === c.id).length
            return (
              <div key={c.id} className="sitem-row">
                <Link className="sitem" to={`/tasks?cat=${c.id}`} {...cur(isTasks && params.get('cat') === c.id)}>
                  <span className="cdot" style={{ background: TONE[c.tone][2] }} />
                  <span className="sitem-name">{c.name}</span>
                  {late ? (
                    <span className="badge red tnum" title={`${late} ${t.lateS}`}>
                      {late}
                    </span>
                  ) : (
                    <span className="badge ghost tnum">{n}</span>
                  )}
                </Link>
                {admin && (
                  <button
                    type="button"
                    className="sitem-edit"
                    aria-label={t.editCat}
                    title={t.editCat}
                    onClick={() => startEditCat(c)}
                  >
                    <PencilSimple className="icon" />
                  </button>
                )}
              </div>
            )
          })}
          {adding && (
            <form className="add-cat" onSubmit={addCategory}>
              <input ref={nameRef} placeholder={t.catName} aria-label={t.catName} autoComplete="off" maxLength={60} />
              <div className="swatches">
                {TONES.map((k) => (
                  <button key={k} type="button" style={{ background: TONE[k][2] }} aria-pressed={tone === k} aria-label={k} onClick={() => setTone(k)} />
                ))}
              </div>
              <div style={{ display: 'flex', gap: 6 }}>
                <button className="sbtn primary" type="submit">
                  {t.add}
                </button>
                <button className="sbtn" type="button" onClick={() => setAdding(false)}>
                  {t.cancel}
                </button>
              </div>
            </form>
          )}
        </div>

        <div className="sgroup">
          <div className="slabel">
            {t.members}
            <button onClick={() => (nav('/team'), onClose())} aria-label={t.team}>
              <UsersThree className="icon" weight="bold" />
            </button>
          </div>
          {s.people
            .filter((p) => p.active)
            .map((p) => {
              const mine = openTasks.filter((x) => x.assigneeIds.includes(p.id))
              const late = mine.filter((x) => dueState(x.due, false, today).kind === 'late').length
              return (
                <div className="member" key={p.id}>
                  <Avatar id={p.id} />
                  <div>
                    <b>{p.name}</b>
                    <small className="tnum">
                      {mine.length} {t.open}
                      {late > 0 && (
                        <>
                          {' · '}
                          <span style={{ color: '#ff8189' }}>
                            {late} {t.lateS}
                          </span>
                        </>
                      )}
                    </small>
                    {admin && p.lastSeenAt !== undefined && (
                      <small
                        className={`tnum seen ${isRecentlySeen(p.lastSeenAt, now) ? 'on' : ''}`}
                        title={p.lastSeenAt ? fmtDateTime(s.lang, p.lastSeenAt) : undefined}
                      >
                        {isRecentlySeen(p.lastSeenAt, now) && <span className="seen-dot" aria-hidden="true" />}
                        {fmtLastSeen(s.lang, t, p.lastSeenAt, now)}
                      </small>
                    )}
                  </div>
                </div>
              )
            })}
        </div>
      </div>

      <div className="side-foot">
        {canInstall && !isStandalone() && (
          <button
            type="button"
            className="sbtn primary"
            style={{ justifyContent: 'center' }}
            onClick={() => {
              promptInstall().catch(() => {})
            }}
          >
            <DownloadSimple className="icon" weight="bold" />
            {t.installApp}
          </button>
        )}
        <Link className="side-me" to="/team">
          <Avatar id={s.me.id} />
          <div className="side-me-info">
            <b>{s.me.name}</b>
            <small>{s.me.role === 'admin' ? t.admin : t.member}</small>
          </div>
        </Link>
        <div className="side-actions">
          <button className="sbtn" onClick={() => s.setLang(s.lang === 'ar' ? 'en' : 'ar')}>
            <GlobeSimple className="icon" />
            {t.langSwitch}
          </button>
          <button
            className="sbtn"
            onClick={() => {
              nav('/team')
              onClose()
            }}
            aria-label={t.notifications}
            title={t.notifications}
          >
            <Bell className="icon" />
          </button>
          <button className="sbtn" onClick={toggleTheme} aria-label={t.theme} title={t.theme}>
            <Moon className="icon" />
          </button>
          <button className="sbtn" onClick={onSignOut} aria-label={t.signOut} title={t.signOut}>
            <SignOut className="icon flip" />
          </button>
        </div>
      </div>
    </aside>
  )
}

function BottomNav() {
  const { t, openNewTask } = useStore()
  const loc = useLocation()
  const nav = useNavigate()
  const p = loc.pathname
  const item = (to: string, on: boolean, Icon: typeof House, label: string) => (
    <button onClick={() => nav(to)} aria-current={on ? 'true' : undefined} aria-label={label}>
      <Icon className="icon" weight="fill" />
      <span>{label}</span>
    </button>
  )
  return (
    <nav className="bnav">
      {item('/', p === '/', House, t.overview)}
      {item('/tasks', p === '/tasks', SquaresFour, t.board)}
      {item('/projects', p.startsWith('/projects'), FolderSimple, t.projects)}
      <button className="plus" onClick={() => openNewTask()} aria-label={t.newTask}>
        <Plus className="icon" weight="bold" />
      </button>
    </nav>
  )
}

function Toast() {
  const { toastMsg } = useStore()
  const [on, setOn] = useState(false)
  useEffect(() => {
    if (!toastMsg) return
    setOn(false)
    const a = requestAnimationFrame(() => setOn(true))
    const b = setTimeout(() => setOn(false), 2400)
    return () => {
      cancelAnimationFrame(a)
      clearTimeout(b)
    }
  }, [toastMsg])
  return (
    <div className={`toast ${on ? 'on' : ''}`} role="status" aria-live="polite">
      <SealCheck className="icon" weight="fill" />
      <span>{toastMsg?.text}</span>
    </div>
  )
}

export function Shell({ children, overlays, onSignOut }: { children: ReactNode; overlays: ReactNode; onSignOut: () => void }) {
  const s = useStore()
  const [side, setSide] = useState(false)
  const loc = useLocation()
  useEffect(() => setSide(false), [loc.pathname, loc.search])
  const scrim = side || !!s.openTaskId || !!s.newTask || s.newProject || !!s.completingTask

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      if (s.completingTask) s.closeCompleteTask()
      else if (s.newTask) s.closeNewTask()
      else if (s.newProject) s.setNewProject(false)
      else if (s.openTaskId) s.openTask(null)
      else setSide(false)
    }
    document.addEventListener('keydown', key)
    return () => document.removeEventListener('keydown', key)
  }, [s])

  return (
    <MenuCtx.Provider value={() => setSide(true)}>
      <div className="shell">
        <div className="app">
          <Sidebar open={side} onClose={() => setSide(false)} onSignOut={onSignOut} />
          <main className="main">{children}</main>
        </div>
      </div>
      <BottomNav />
      <div
        className={`scrim ${scrim ? 'on' : ''}`}
        onClick={() => {
          if (s.completingTask) s.closeCompleteTask()
          else if (s.newTask) s.closeNewTask()
          else if (s.newProject) s.setNewProject(false)
          else if (side) setSide(false)
          else s.openTask(null)
        }}
      />
      {overlays}
      <Toast />
    </MenuCtx.Provider>
  )
}
