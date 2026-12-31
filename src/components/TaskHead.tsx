import { CalendarBlank, FolderSimple, FunnelSimple, Kanban, ListChecks, MagnifyingGlass, SlidersHorizontal, SortAscending, User, X } from '@phosphor-icons/react'
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import type { Task } from '../../shared/types'
import { useIsPhone, useSaved } from '../lib/hooks'
import { matches } from '../lib/text'
import { useStore } from '../store'
import { Dropdown } from './Pickers'
import { Seg } from './Seg'
import { Keep, Sheet } from './Sheet'
import type { Sort } from './TaskViews'
import { everyone, Kbd, TONE } from './ui'

export type Mode = 'list' | 'board' | 'cal'

/** List or board, as someone left it; a phone starts on the list, a desktop on the board. */
export const useMode = () => useSaved<Mode>('sb-view', matchMedia('(max-width: 767px)').matches ? 'list' : 'board', ['list', 'board'])

export function ModeSeg({ mode, onMode }: { mode: Mode; onMode: (m: Mode) => void }) {
  const { t } = useStore()
  return (
    <Seg
      className="modes"
      label={t.options}
      value={mode}
      onChange={onMode}
      options={[
        { v: 'list', label: t.list, icon: <ListChecks className="icon" /> },
        { v: 'board', label: t.boardV, icon: <Kanban className="icon" /> },
        { v: 'cal', label: t.calV, icon: <CalendarBlank className="icon" /> },
      ]}
    />
  )
}

export type Filters = { q: string; sort: Sort; cat: string; project: string; /** A person's id, or 'all'. */ who: string }
export const NO_FILTERS: Filters = { q: '', sort: 'due', cat: 'all', project: 'all', who: 'all' }
export const isFiltered = (f: Filters) => !!f.q.trim() || f.cat !== 'all' || f.project !== 'all' || f.who !== 'all'

export function applyFilters(tasks: Task[], f: Filters) {
  const q = f.q.trim()
  return tasks.filter(
    (x) =>
      (f.cat === 'all' || x.categoryId === f.cat) &&
      (f.project === 'all' || (f.project === '-' ? !x.projectId : x.projectId === f.project)) &&
      (f.who === 'all' || everyone(x).includes(f.who)) &&
      (!q || matches(q, x.title, x.description)),
  )
}

/** Filters beside each other on a desktop; behind one button on a phone, where the search on top finds tasks. */
export function Toolbar({ f, set, showProject = true, sortable = true }: { f: Filters; set: (p: Partial<Filters>) => void; showProject?: boolean; sortable?: boolean }) {
  const s = useStore()
  const { t } = s
  const phone = useIsPhone()
  const [q, setQ] = useState(f.q)
  const [sheet, setSheet] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => {
    const h = setTimeout(() => q !== f.q && set({ q }), 120)
    return () => clearTimeout(h)
  }, [q]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => setQ(f.q), [f.q])

  const search = (
    <label className="search">
      <MagnifyingGlass className="icon" />
      <input
        ref={input}
        data-filter
        type="text"
        placeholder={t.filterPh}
        value={q}
        onChange={(e) => setQ(e.target.value)}
        onKeyDown={(e) => e.key === 'Escape' && (setQ(''), e.currentTarget.blur())}
        aria-label={t.filterPh}
        autoComplete="off"
      />
      {q ? (
        <button type="button" className="ibtn sm" aria-label={t.clearFilters} onClick={() => (setQ(''), input.current?.focus())}>
          <X className="icon" weight="bold" />
        </button>
      ) : (
        <Kbd>/</Kbd>
      )}
    </label>
  )

  // A filter that is on keeps a filled background, so it is never a surprise.
  const cls = (on: boolean) => (phone ? 'full' : `ghost ${on ? 'set' : ''}`)
  const sort = sortable && (
    <Dropdown
      className={cls(false)}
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
  )
  const cat = (
    <Dropdown
      className={cls(f.cat !== 'all')}
      icon={<FunnelSimple className="icon" />}
      value={f.cat}
      options={[{ v: 'all', label: t.allCats }, ...s.categories.filter((c) => c.active || c.id === f.cat).map((c) => ({ v: c.id, label: c.name, sw: TONE[c.tone][2] }))]}
      onChange={(v) => set({ cat: v })}
      label={t.category}
    />
  )
  const project = showProject && (
    <Dropdown
      className={cls(f.project !== 'all')}
      icon={<FolderSimple className="icon" />}
      value={f.project}
      options={[{ v: 'all', label: t.allProjects }, { v: '-', label: t.noProject }, ...s.projects.filter((p) => p.status !== 'done' || p.id === f.project).map((p) => ({ v: p.id, label: p.name }))]}
      onChange={(v) => set({ project: v })}
      label={t.project}
    />
  )
  const who = (
    <Dropdown
      className={cls(f.who !== 'all')}
      icon={<User className="icon" />}
      value={f.who}
      options={[
        { v: 'all', label: t.everyone },
        { v: s.me.id, label: t.mine, who: s.me.id },
        ...s.people.filter((p) => (p.active || p.id === f.who) && p.id !== s.me.id).map((p) => ({ v: p.id, label: p.name, who: p.id })),
      ]}
      onChange={(v) => set({ who: v })}
      label={t.assignee}
    />
  )

  if (phone) {
    const n = [f.cat, showProject ? f.project : 'all', f.who].filter((x) => x !== 'all').length
    return (
      <>
        <button type="button" className={`tbtn ${n ? 'set' : ''}`} onClick={() => setSheet(true)} aria-label={t.options}>
          <SlidersHorizontal className="icon" />
          {n > 0 && <span className="badge tnum">{n}</span>}
        </button>
        <Keep value={sheet}>
          {() => (
            <Sheet
              title={t.options}
              label={t.options}
              onClose={() => setSheet(false)}
              footer={
                n > 0 && (
                  <button type="button" className="pillbtn soft" onClick={() => set({ cat: 'all', project: 'all', who: 'all' })}>
                    {t.clearFilters}
                  </button>
                )
              }
            >
              <div className="field">
                <span className="label">{t.assignee}</span>
                {who}
              </div>
              <div className="field">
                <span className="label">{t.category}</span>
                {cat}
              </div>
              {project && (
                <div className="field">
                  <span className="label">{t.project}</span>
                  {project}
                </div>
              )}
              {sort && (
                <div className="field">
                  <span className="label">{t.sortBy}</span>
                  {sort}
                </div>
              )}
            </Sheet>
          )}
        </Keep>
      </>
    )
  }

  return (
    <div className="toolbar a" style={{ '--i': 1 } as CSSProperties}>
      {search}
      <span className="sep" />
      {sort}
      {who}
      {cat}
      {project}
    </div>
  )
}
