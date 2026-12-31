import { CalendarDots, FolderSimple, House, MagnifyingGlass, Plus, SquaresFour, UserCircle, UsersThree, Wallet } from '@phosphor-icons/react'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { useIsPhone } from '../lib/hooks'
import { matches } from '../lib/text'
import { useStore } from '../store'
import { Sheet } from './Sheet'
import { Avatar, DateChip, PROJECT_STATUS, TONE } from './ui'

type Hit = { key: string; icon: ReactNode; label: string; sub?: string; end?: ReactNode; run: () => void }

/** Find anything by name, or jump to a page. */
export function Search() {
  const s = useStore()
  const { t } = s
  const nav = useNavigate()
  const phone = useIsPhone()
  const [q, setQ] = useState('')
  const [hi, setHi] = useState(0)
  const list = useRef<HTMLDivElement>(null)

  const groups = useMemo(() => {
    const go = (path: string) => () => nav(path)
    const pages: Hit[] = [
      { key: '/', icon: <House className="icon" weight="fill" />, label: t.overview, run: go('/') },
      { key: '/tasks', icon: <SquaresFour className="icon" weight="fill" />, label: t.board, run: go('/tasks') },
      { key: '/projects', icon: <FolderSimple className="icon" weight="fill" />, label: t.projects, run: go('/projects') },
      { key: '/cal', icon: <CalendarDots className="icon" weight="fill" />, label: t.calendar, run: go('/tasks?view=cal') },
      { key: '/team', icon: <UsersThree className="icon" weight="fill" />, label: t.team, run: go('/team') },
      { key: '/billing', icon: <Wallet className="icon" weight="fill" />, label: t.billing, run: go('/billing') },
      { key: '/account', icon: <UserCircle className="icon" weight="fill" />, label: t.account, run: go('/account') },
    ]
    const make: Hit[] = [
      { key: 'nt', icon: <Plus className="icon" weight="bold" />, label: t.newTask, run: () => s.openNewTask() },
      { key: 'np', icon: <Plus className="icon" weight="bold" />, label: t.newProject, run: () => s.setNewProject(true) },
    ]
    if (!q.trim())
      return [
        { label: t.findDo, hits: make },
        { label: t.findGo, hits: pages },
      ]
    const tasks = s.tasks
      .filter((x) => matches(q, x.title, s.project(x.projectId)?.name))
      .sort((a, b) => Number(a.status === 'done') - Number(b.status === 'done') || a.due.localeCompare(b.due))
      .slice(0, 8)
      .map<Hit>((x) => ({
        key: x.id,
        icon: <i className="cdot" style={{ background: TONE[s.category(x.categoryId)?.tone ?? 'grey'][2] }} />,
        label: x.title,
        sub: s.project(x.projectId)?.name ?? s.category(x.categoryId)?.name,
        end: <DateChip due={x.due} done={x.status === 'done'} doneAt={x.doneAt} short />,
        run: () => s.openTask(x.id),
      }))
    const projects = s.projects
      .filter((p) => matches(q, p.name))
      .slice(0, 5)
      .map<Hit>((p) => ({ key: p.id, icon: <FolderSimple className="icon" weight="fill" style={{ color: PROJECT_STATUS.find((x) => x.id === p.status)!.color }} />, label: p.name, sub: t.tasksDone(p.doneCount, p.taskCount), end: <DateChip due={p.due} done={p.status === 'done'} doneAt={p.doneAt} masc short />, run: go(`/projects/${p.id}`) }))
    const people = s.people
      .filter((p) => p.active && matches(q, p.name, p.email))
      .slice(0, 4)
      .map<Hit>((p) => ({ key: p.id, icon: <Avatar id={p.id} size={30} />, label: p.name, sub: p.role === 'admin' ? t.admin : t.member, run: go(`/tasks?who=${p.id}`) }))
    return [
      { label: t.board, hits: tasks },
      { label: t.projects, hits: projects },
      { label: t.team, hits: people },
      { label: t.findGo, hits: [...pages, ...make].filter((p) => matches(q, p.label)) },
    ].filter((g) => g.hits.length)
  }, [q, s.tasks, s.projects, s.people, t]) // eslint-disable-line react-hooks/exhaustive-deps

  const flat = groups.flatMap((g) => g.hits)
  useEffect(() => setHi(0), [q])
  useEffect(() => {
    list.current?.querySelector('.hi')?.scrollIntoView({ block: 'nearest' })
  }, [hi])

  const pick = (h?: Hit) => {
    if (!h) return
    s.setPanel(null)
    h.run()
  }

  let n = -1
  return (
    <Sheet
      top
      label={t.find}
      onClose={() => s.setPanel(null)}
      onSubmit={() => pick(flat[hi])}
      head={
        <label className="find">
          <MagnifyingGlass className="icon" />
          <input
            data-first
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return
              e.preventDefault()
              if (flat.length) setHi((hi + (e.key === 'ArrowDown' ? 1 : flat.length - 1)) % flat.length)
            }}
            placeholder={t.findPh}
            aria-label={t.findPh}
            autoComplete="off"
            enterKeyHint="go"
          />
        </label>
      }
    >
      <div className="hits" ref={list}>
        {!flat.length && <p className="nothing">{t.findNone}</p>}
        {groups.map((g) => (
          <section key={g.label}>
            <h3>{g.label}</h3>
            {g.hits.map((h) => {
              n++
              const at = n
              return (
                <button key={h.key} type="button" className={`hit ${at === hi && (q || !phone) ? 'hi' : ''}`} onMouseMove={() => setHi(at)} onClick={() => pick(h)}>
                  <span className="hit-i">{h.icon}</span>
                  <span className="hit-t">
                    <b dir="auto">{h.label}</b>
                    {h.sub && (
                      <small className="tnum" dir="auto">
                        {h.sub}
                      </small>
                    )}
                  </span>
                  {h.end}
                </button>
              )
            })}
          </section>
        ))}
      </div>
    </Sheet>
  )
}
