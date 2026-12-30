import { CalendarBlank, FolderSimple, Kanban, ListChecks, MagnifyingGlass, SlidersHorizontal, SortAscending, User, X } from '@phosphor-icons/react'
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
export const MODES: Mode[] = ['list', 'board', 'cal']

/** The view someone used last; a phone starts on the list, a desktop on the board. */
export const useMode = () => useSaved<Mode>('sb-view', matchMedia('(max-width: 767px)').matches ? 'list' : 'board', MODES)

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

export type Filters = { q: string; sort: Sort; cat: string; project: string; mine: boolean }
export const NO_FILTERS: Filters = { q: '', sort: 'due', cat: 'all', project: 'all', mine: false }
export const isFiltered = (f: Filters) => !!f.q.trim() || f.cat !== 'all' || f.project !== 'all' || f.mine

export function applyFilters(tasks: Task[], f: Filters, me: string) {
  const q = f.q.trim()
  return tasks.filter(
    (x) =>
      (f.cat === 'all' || x.categoryId === f.cat) &&
      (f.project === 'all' || (f.project === '-' ? !x.projectId : x.projectId === f.project)) &&
      (!f.mine || everyone(x).includes(me)) &&
      (!q || matches(q, x.title, x.description)),
  )
}

export function Toolbar({ f, set, tasks, showProject = true }: { f: Filters; set: (p: Partial<Filters>) => void; /** What the category counts are about. */ tasks: Task[]; showProject?: boolean }) {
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

  // On a phone the chosen category can be past the edge of the row.
  const row = useRef<HTMLDivElement>(null)
  useEffect(() => {
    row.current?.querySelector('[aria-pressed="true"]')?.scrollIntoView({ block: 'nearest', inline: 'center' })
  }, [f.cat])

  const open = tasks.filter((x) => x.status !== 'done')
  const cats = s.categories.filter((c) => c.active && (showProject || tasks.some((x) => x.categoryId === c.id)))
  const chips = cats.length > 1 && (
    <div ref={row} className={`chips noscroll ${showProject ? 'in-side' : ''}`} role="group" aria-label={t.category}>
      <button type="button" className="chip" aria-pressed={f.cat === 'all'} onClick={() => set({ cat: 'all' })}>
        {t.allCats}
      </button>
      {cats.map((c) => (
        <button key={c.id} type="button" className="chip" aria-pressed={f.cat === c.id} onClick={() => set({ cat: f.cat === c.id ? 'all' : c.id })}>
          <i style={{ background: TONE[c.tone][2] }} />
          {c.name}
          <span className="tnum">{open.filter((x) => x.categoryId === c.id).length}</span>
        </button>
      ))}
    </div>
  )

  const mine = (
    <button type="button" className="btn soft" aria-pressed={f.mine} onClick={() => set({ mine: !f.mine })}>
      <User className="icon" weight={f.mine ? 'fill' : 'regular'} />
      {t.me}
    </button>
  )
  const project = (cls: string) =>
    showProject && (
      <Dropdown
        className={cls}
        icon={<FolderSimple className="icon" />}
        value={f.project}
        options={[{ v: 'all', label: t.allProjects }, { v: '-', label: t.noProject }, ...s.projects.filter((p) => p.status !== 'done').map((p) => ({ v: p.id, label: p.name }))]}
        onChange={(v) => set({ project: v })}
        label={t.project}
      />
    )
  const sort = (cls: string) => (
    <Dropdown
      className={cls}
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

  // A small project needs no filters.
  if (phone && !chips && tasks.length < 8) return null
  if (phone)
    return (
      <div className="bar a" style={{ '--i': 1 } as CSSProperties}>
        {chips || <span className="grow" />}
        <button type="button" className={`ico filled ${f.mine || f.project !== 'all' || f.sort !== 'due' ? 'set' : ''}`} onClick={() => setSheet(true)} aria-label={t.options}>
          <SlidersHorizontal className="icon" />
        </button>
        <Keep value={sheet}>
          {() => (
            <Sheet title={t.options} label={t.options} onClose={() => setSheet(false)}>
              <div className="field">
                <Seg
                  className="wide"
                  label={t.assignee}
                  value={f.mine ? 'mine' : 'all'}
                  options={[
                    { v: 'all', label: t.scopeAll },
                    { v: 'mine', label: t.scopeMine },
                  ]}
                  onChange={(v) => set({ mine: v === 'mine' })}
                />
              </div>
              {showProject && (
                <div className="field">
                  <span className="label">{t.project}</span>
                  {project('full')}
                </div>
              )}
              <div className="field">
                <span className="label">{t.sortBy}</span>
                {sort('full')}
              </div>
            </Sheet>
          )}
        </Keep>
      </div>
    )

  return (
    <div className="bar a" style={{ '--i': 1 } as CSSProperties}>
      <label className="search">
        <MagnifyingGlass className="icon" />
        <input ref={input} data-filter type="text" placeholder={t.filterPh} value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === 'Escape' && (setQ(''), e.currentTarget.blur())} aria-label={t.filterPh} />
        {q ? (
          <button type="button" className="ico sm" aria-label={t.clearFilters} onClick={() => (setQ(''), input.current?.focus())}>
            <X className="icon" weight="bold" />
          </button>
        ) : (
          <Kbd>/</Kbd>
        )}
      </label>
      {chips}
      <span className="grow" />
      {mine}
      {project('soft')}
      {sort('soft')}
    </div>
  )
}
