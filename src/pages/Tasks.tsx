import { Plus } from '@phosphor-icons/react'
import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { MenuButton } from '../components/Shell'
import { applyFilters, Seg, Toolbar, useIsPhone, type Filters, type Mode } from '../components/TaskHead'
import { Board, CalendarView, ListView, PhoneList } from '../components/TaskViews'
import { useStore } from '../store'

export default function Tasks() {
  const s = useStore()
  const { t } = s
  const [params, setParams] = useSearchParams()
  const phone = useIsPhone()
  const mode = (['board', 'list', 'cal'].includes(params.get('view') ?? '') ? params.get('view') : 'board') as Mode
  const cat = params.get('cat') ?? 'all'
  const [f, setF] = useState<Omit<Filters, 'cat'>>({ q: '', sort: 'due', project: 'all', mine: false })
  const filters = { ...f, cat }
  const shown = useMemo(() => applyFilters(s.tasks, filters, s.me.id), [s.tasks, f, cat, s.me.id]) // eslint-disable-line react-hooks/exhaustive-deps
  const title = cat === 'all' ? (mode === 'cal' ? t.calendar : t.board) : (s.category(cat)?.name ?? t.board)

  const setParam = (k: string, v: string | null) => {
    const next = new URLSearchParams(params)
    if (v) next.set(k, v)
    else next.delete(k)
    setParams(next, { replace: true })
  }

  const deepTask = params.get('task')
  useEffect(() => {
    if (!deepTask) return
    s.openTask(deepTask)
    const next = new URLSearchParams(params)
    next.delete('task')
    setParams(next, { replace: true })
  }, [deepTask]) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="enter" style={{ display: 'contents' }} key={`${cat}`}>
      <div className="head a" style={{ '--i': 0 } as React.CSSProperties}>
        <MenuButton />
        <h1>{title}</h1>
        <Seg mode={mode} onMode={(m) => setParam('view', m === 'board' ? null : m)} />
        <div className="grow" />
        <button className="pillbtn accent" onClick={() => s.openNewTask(cat !== 'all' ? { categoryId: cat } : {})}>
          <Plus className="icon" weight="bold" />
          {t.newTask}
        </button>
      </div>
      <Toolbar
        f={filters}
        set={(p) => {
          if (p.cat !== undefined) setParam('cat', p.cat === 'all' ? null : p.cat)
          const { cat: _c, ...rest } = p
          if (Object.keys(rest).length) setF((x) => ({ ...x, ...rest }))
        }}
      />
      {!s.loaded ? null : mode === 'board' ? (
        <Board tasks={shown} sort={f.sort} />
      ) : mode === 'list' ? (
        phone ? (
          <PhoneList tasks={shown} sort={f.sort} />
        ) : (
          <ListView tasks={shown} sort={f.sort} />
        )
      ) : (
        <CalendarView tasks={shown} />
      )}
    </div>
  )
}
