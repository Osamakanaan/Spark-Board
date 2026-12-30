import { PencilSimple, X } from '@phosphor-icons/react'
import { useMemo, useState, type CSSProperties } from 'react'
import { useSearchParams } from 'react-router-dom'
import { PageHead } from '../components/Shell'
import { applyFilters, isFiltered, MODES, ModeSeg, NO_FILTERS, Toolbar, useMode, type Filters, type Mode } from '../components/TaskHead'
import { Board, CalendarView, ListView, TaskEmpty } from '../components/TaskViews'
import { Skeleton, TONE } from '../components/ui'
import { useIsPhone } from '../lib/hooks'
import { useStore } from '../store'

export default function Tasks() {
  const s = useStore()
  const { t } = s
  const phone = useIsPhone()
  const [params, setParams] = useSearchParams()
  const [saved, setSaved] = useMode()
  const asked = params.get('view') as Mode | null
  const mode = asked && MODES.includes(asked) ? asked : saved
  const cat = params.get('cat') ?? 'all'
  const [f, setF] = useState<Omit<Filters, 'cat'>>(NO_FILTERS)
  const filters: Filters = { ...f, cat }
  const shown = useMemo(() => applyFilters(s.tasks, filters, s.me.id), [s.tasks, f, cat, s.me.id]) // eslint-disable-line react-hooks/exhaustive-deps
  const category = cat === 'all' ? undefined : s.category(cat)
  const newDefaults = category ? { categoryId: category.id } : {}

  const setParam = (k: string, v: string | null) => {
    const next = new URLSearchParams(params)
    if (v) next.set(k, v)
    else next.delete(k)
    setParams(next, { replace: true })
  }
  const set = (p: Partial<Filters>) => {
    const { cat: c, ...rest } = p
    if (c !== undefined) setParam('cat', c === 'all' ? null : c)
    if (Object.keys(rest).length) setF((x) => ({ ...x, ...rest }))
  }
  const clear = () => {
    setF({ ...NO_FILTERS, sort: f.sort })
    setParam('cat', null)
  }
  const empty = <TaskEmpty filtered={isFiltered(filters) && s.tasks.length > 0} onClear={clear} newDefaults={newDefaults} />
  const openCount = shown.filter((x) => x.status !== 'done').length

  return (
    <div className="enter" key={cat}>
      <PageHead
        title={
          category ? (
            <>
              <i className="h-dot" style={{ background: TONE[category.tone][2] }} />
              {category.name}
            </>
          ) : (
            t.board
          )
        }
        count={s.loaded ? openCount : undefined}
        beside={
          category && (
            <>
              {s.me.role === 'admin' && (
                <button type="button" className="ico" onClick={() => s.setCatEdit(category)} aria-label={t.editCat} title={t.editCat}>
                  <PencilSimple className="icon" />
                </button>
              )}
              {!phone && (
                <button type="button" className="ico" onClick={() => setParam('cat', null)} aria-label={t.clearFilters} title={t.clearFilters}>
                  <X className="icon" weight="bold" />
                </button>
              )}
            </>
          )
        }
      >
        <ModeSeg
          mode={mode}
          onMode={(m) => {
            setSaved(m)
            if (asked) setParam('view', null)
          }}
        />
      </PageHead>
      <Toolbar f={filters} set={set} tasks={s.tasks} />
      <div className="view" key={mode} style={{ '--i': 2 } as CSSProperties}>
        {!s.loaded ? (
          <Skeleton rows={7} />
        ) : mode === 'board' ? (
          shown.length ? (
            <Board tasks={shown} sort={f.sort} newDefaults={newDefaults} />
          ) : (
            empty
          )
        ) : mode === 'list' ? (
          <ListView tasks={shown} sort={f.sort} empty={empty} />
        ) : (
          <CalendarView tasks={shown} projects={cat === 'all' && !f.mine && !f.q.trim() ? s.projects.filter((p) => f.project === 'all' || p.id === f.project) : []} newDefaults={newDefaults} />
        )}
      </div>
    </div>
  )
}
