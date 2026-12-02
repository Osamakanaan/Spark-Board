import { CalendarBlank, FolderSimple, FunnelSimple, Kanban, ListChecks, MagnifyingGlass, SortAscending, User } from '@phosphor-icons/react'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { Task } from '../../shared/types'
import { useStore } from '../store'
import { Dropdown } from './Pickers'
import type { Sort } from './TaskViews'
import { TONE } from './ui'

export type Mode = 'board' | 'list' | 'cal'

/** Segmented control whose dark thumb slides to the chosen button. */
export function Seg({ mode, onMode }: { mode: Mode; onMode: (m: Mode) => void }) {
  const { t, lang } = useStore()
  const ref = useRef<HTMLDivElement>(null)
  const prev = useRef<{ left: number; width: number } | null>(null)
  useLayoutEffect(() => {
    const seg = ref.current
    if (!seg) return
    const th = seg.querySelector<HTMLElement>('.thumb')!
    const place = (animate: boolean) => {
      const b = seg.querySelector<HTMLElement>('[aria-pressed="true"]')
      if (!b) return
      const r = { left: b.offsetLeft, width: b.offsetWidth }
      if (!animate || !prev.current) th.style.transition = 'none'
      th.style.left = `${r.left}px`
      th.style.width = `${r.width}px`
      void th.offsetWidth
      th.style.transition = ''
      prev.current = r
    }
    place(true)
    const onResize = () => place(false)
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [mode, lang])
  const b = (m: Mode, Icon: typeof Kanban, label: string) => (
    <button aria-pressed={mode === m} onClick={() => onMode(m)}>
      <Icon className="icon" />
      {label}
    </button>
  )
  return (
    <div className="seg" ref={ref}>
      <span className="thumb" />
      {b('list', ListChecks, t.list)}
      {b('board', Kanban, t.boardV)}
      {b('cal', CalendarBlank, t.calV)}
    </div>
  )
}

export type Filters = { q: string; sort: Sort; cat: string; project: string; mine: boolean }

export function applyFilters(tasks: Task[], f: Filters, me: string) {
  const q = f.q.trim().toLowerCase()
  return tasks.filter(
    (x) =>
      (f.cat === 'all' || x.categoryId === f.cat) &&
      (f.project === 'all' || (f.project === '-' ? !x.projectId : x.projectId === f.project)) &&
      (!f.mine || x.assigneeId === me || x.memberIds.includes(me)) &&
      (!q || x.title.toLowerCase().includes(q) || x.description.toLowerCase().includes(q)),
  )
}

export function Toolbar({ f, set, showProject = true, showCat = true }: { f: Filters; set: (p: Partial<Filters>) => void; showProject?: boolean; showCat?: boolean }) {
  const s = useStore()
  const { t } = s
  const [q, setQ] = useState(f.q)
  useEffect(() => {
    const h = setTimeout(() => set({ q }), 120)
    return () => clearTimeout(h)
  }, [q]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="toolbar a" style={{ '--i': 1 } as React.CSSProperties}>
      <label className="search">
        <MagnifyingGlass className="icon" />
        <input type="search" placeholder={t.search} value={q} onChange={(e) => setQ(e.target.value)} aria-label={t.search} />
      </label>
      <span className="sep" />
      <Dropdown
        className="ghost"
        icon={<SortAscending className="icon" />}
        value={f.sort}
        options={[
          { v: 'due', label: t.sDue },
          { v: 'prio', label: t.sPrio },
          { v: 'new', label: t.sNew },
        ]}
        onChange={(v) => set({ sort: v as Sort })}
        label={t.sortBy}
      />
      {showCat && (
        <Dropdown
          className="ghost"
          icon={<FunnelSimple className="icon" />}
          value={f.cat}
          options={[{ v: 'all', label: t.filters }, ...s.categories.filter((c) => c.active).map((c) => ({ v: c.id, label: c.name, sw: TONE[c.tone][2] }))]}
          onChange={(v) => set({ cat: v })}
          label={t.category}
        />
      )}
      {showProject && (
        <Dropdown
          className="ghost"
          icon={<FolderSimple className="icon" />}
          value={f.project}
          options={[
            { v: 'all', label: t.allProjects },
            { v: '-', label: t.noProject },
            ...s.projects.filter((p) => p.status !== 'done').map((p) => ({ v: p.id, label: p.name })),
          ]}
          onChange={(v) => set({ project: v })}
          label={t.project}
        />
      )}
      <button className="tbtn" aria-pressed={f.mine} onClick={() => set({ mine: !f.mine })}>
        <User className="icon" weight={f.mine ? 'fill' : 'regular'} />
        {t.me}
      </button>
    </div>
  )
}

export function useIsPhone() {
  const q = '(max-width: 767px)'
  const [phone, setPhone] = useState(() => matchMedia(q).matches)
  useEffect(() => {
    const m = matchMedia(q)
    const f = () => setPhone(m.matches)
    m.addEventListener('change', f)
    return () => m.removeEventListener('change', f)
  }, [])
  return phone
}
