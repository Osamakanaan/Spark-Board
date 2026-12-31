import { PencilSimple, X } from '@phosphor-icons/react'
import { useMemo, useState, type ReactNode } from 'react'
import { useSearchParams } from 'react-router-dom'
import { addDays, dueState, fromDay } from '../../shared/dates'
import type { Task } from '../../shared/types'
import { PageHead } from '../components/Shell'
import { applyFilters, isFiltered, ModeSeg, NO_FILTERS, Toolbar, useMode, type Filters, type Mode } from '../components/TaskHead'
import { Board, CalendarView, ListView, TaskEmpty } from '../components/TaskViews'
import { Avatar, Skeleton, TONE } from '../components/ui'
import { useIsPhone } from '../lib/hooks'
import { useStore } from '../store'

/** What the overview's tiles open: the tasks behind the number. */
export const SHOW = {
  today: (x: Task, today: string) => x.status !== 'done' && x.due === today,
  doing: (x: Task) => x.status === 'doing' || x.status === 'review',
  late: (x: Task, today: string) => dueState(x.due, x.status === 'done', today).kind === 'late',
  done: (x: Task, today: string) => x.status === 'done' && (x.doneAt ?? 0) >= fromDay(addDays(today, -30)).getTime(),
}
type Show = keyof typeof SHOW

export default function Tasks() {
  const s = useStore()
  const { t, today } = s
  const phone = useIsPhone()
  const [params, setParams] = useSearchParams()
  const [saved, setSaved] = useMode()
  const cat = params.get('cat') ?? 'all'
  const who = params.get('who') ?? 'all'
  const show = params.get('show') as Show | null
  const asked = params.get('view')
  const mode: Mode = asked === 'cal' ? 'cal' : show ? 'list' : saved
  const [f, setF] = useState<Omit<Filters, 'cat' | 'who'>>(NO_FILTERS)
  const filters: Filters = { ...f, cat, who }
  const shown = useMemo(
    () => applyFilters(show && SHOW[show] ? s.tasks.filter((x) => SHOW[show](x, today)) : s.tasks, filters),
    [s.tasks, f, cat, who, show, today], // eslint-disable-line react-hooks/exhaustive-deps
  )
  const category = cat === 'all' ? undefined : s.category(cat)
  const person = who === 'all' ? undefined : s.person(who)
  const newDefaults = { ...(category ? { categoryId: category.id } : {}), ...(person ? { assigneeIds: [person.id] } : {}) }

  const setParam = (p: Record<string, string | null>) => {
    const next = new URLSearchParams(params)
    for (const [k, v] of Object.entries(p)) v ? next.set(k, v) : next.delete(k)
    setParams(next, { replace: true })
  }
  const set = (p: Partial<Filters>) => {
    const { cat: c, who: w, ...rest } = p
    if (c !== undefined || w !== undefined) setParam({ ...(c !== undefined ? { cat: c === 'all' ? null : c } : {}), ...(w !== undefined ? { who: w === 'all' ? null : w } : {}) })
    if (Object.keys(rest).length) setF((x) => ({ ...x, ...rest }))
  }
  const clear = () => {
    setF({ ...NO_FILTERS, sort: f.sort })
    setParam({ cat: null, who: null, show: null })
  }

  const names = { today: t.kToday, doing: t.kDoing, late: t.kLate, done: t.kDone }
  let title: ReactNode = mode === 'cal' ? t.calendar : t.board
  if (show && names[show]) title = names[show]
  else if (category)
    title = (
      <>
        <i className="h-dot" style={{ background: TONE[category.tone][2] }} />
        <span>{category.name}</span>
      </>
    )
  else if (person)
    title = (
      <>
        <Avatar id={person.id} size={42} />
        <span>{person.id === s.me.id ? t.mine : person.name}</span>
      </>
    )
  const narrowed = !!(show || category || person)
  const toolbar = <Toolbar f={filters} set={set} sortable={mode !== 'cal'} />

  return (
    <div className="enter">
      <PageHead
        title={title}
        beside={
          narrowed && (
            <span className="head-b">
              {category && s.me.role === 'admin' && (
                <button type="button" className="ibtn" onClick={() => s.setCatEdit(category)} aria-label={t.editCat} title={t.editCat}>
                  <PencilSimple className="icon" />
                </button>
              )}
              <button type="button" className="ibtn x" onClick={() => setParam({ cat: null, who: null, show: null })} aria-label={t.clearFilters} title={t.clearFilters}>
                <X className="icon" weight="bold" />
              </button>
            </span>
          )
        }
        tabs={
          <>
            <ModeSeg
              mode={mode}
              onMode={(m) => {
                if (m !== 'cal') setSaved(m)
                setParam({ view: m === 'cal' ? 'cal' : null, ...(m === 'list' ? {} : { show: null }) })
              }}
            />
            {phone && toolbar}
          </>
        }
        action={{ label: t.newTask, run: () => s.openNewTask(newDefaults), inNav: true }}
      />
      {!phone && toolbar}
      <div className="view" key={`${mode}${cat}${who}${show}`}>
        {!s.loaded ? (
          <Skeleton rows={6} className={mode === 'board' ? 'cards' : ''} />
        ) : mode === 'cal' ? (
          <CalendarView tasks={shown} projects={!narrowed && !f.q.trim() ? s.projects.filter((p) => f.project === 'all' || p.id === f.project) : []} newDefaults={newDefaults} />
        ) : !shown.length ? (
          <TaskEmpty filtered={(isFiltered(filters) || !!show) && s.tasks.length > 0} onClear={clear} newDefaults={newDefaults} />
        ) : mode === 'board' ? (
          <Board tasks={shown} sort={f.sort} newDefaults={newDefaults} />
        ) : (
          <ListView tasks={shown} sort={f.sort} />
        )}
      </div>
    </div>
  )
}
