import { CaretLeft, CaretRight, ChatCircle, CheckSquare, FlagBanner, Plus } from '@phosphor-icons/react'
import { useState, type CSSProperties } from 'react'
import { useNavigate } from 'react-router-dom'
import { addDays, dueState, fromDay, toDay } from '../../shared/dates'
import type { Project, Task, TaskDetail, TaskStatus } from '../../shared/types'
import type { Dict } from '../i18n'
import { api, errCode } from '../lib/api'
import { fmtLong, fmtMonth, weekOf } from '../lib/format'
import { useIsPhone } from '../lib/hooks'
import { useStore, type NewTaskDefaults } from '../store'
import { MiniFuse, startDay } from './Fuse'
import { firstOf, monthCells, usePopover } from './Pickers'
import { Avatars, Cat, Due, Empty, everyone, Moved, Prio, PRIO_RANK, STATUSES, StatusGlyph, TONE } from './ui'

export type Sort = 'due' | 'prio' | 'new'

const byDue = (a: Task, b: Task) => a.due.localeCompare(b.due) || PRIO_RANK[b.priority] - PRIO_RANK[a.priority]
const byDone = (a: Task, b: Task) => (b.doneAt ?? 0) - (a.doneAt ?? 0)
export const sorter = (sort: Sort) => (sort === 'prio' ? (a: Task, b: Task) => PRIO_RANK[b.priority] - PRIO_RANK[a.priority] || byDue(a, b) : sort === 'new' ? (a: Task, b: Task) => b.createdAt - a.createdAt : byDue)

type GroupKey = 'late' | 'today' | 'tomorrow' | 'week' | 'later' | 'done'
const GROUPS: [GroupKey, 'gLate' | 'gToday' | 'gTomorrow' | 'gWeek' | 'gLater' | 'gDone'][] = [
  ['late', 'gLate'],
  ['today', 'gToday'],
  ['tomorrow', 'gTomorrow'],
  ['week', 'gWeek'],
  ['later', 'gLater'],
  ['done', 'gDone'],
]
export function groupTasks(tasks: Task[], today: string, t: Dict, sort: Sort = 'due') {
  const of = (x: Task): GroupKey => {
    const s = dueState(x.due, x.status === 'done', today)
    return s.kind === 'soon' ? (s.days === 1 ? 'tomorrow' : 'week') : s.kind
  }
  return GROUPS.map(([key, label]) => ({ key, label: t[label], tasks: tasks.filter((x) => of(x) === key).sort(key === 'done' ? byDone : sorter(sort)) })).filter((g) => g.tasks.length)
}

/** Moves a task to another step at once; "done" asks for the finishing note first. */
export function useSetStatus() {
  const s = useStore()
  const send = async (task: Task, status: TaskStatus, undoTo?: TaskStatus) => {
    s.showTask({ ...task, status, doneAt: status === 'done' ? Date.now() : null })
    try {
      const r = await api<{ task: TaskDetail }>(`/tasks/${task.id}`, { method: 'PATCH', body: { status } })
      s.putTask(r.task)
      s.setFlash(task.id)
      s.toast(s.t.tStatus(s.t[status]), undoTo && { label: s.t.undo, run: () => send(r.task, undoTo) })
    } catch (e) {
      s.showTask(task)
      s.toast(s.t.errors[errCode(e)])
    }
  }
  return (task: Task, status: TaskStatus) => {
    if (task.status === status) return
    if (status === 'done') s.startCompleteTask(task)
    else send(task, status, task.status)
  }
}

/** One task on two lines: what it is, then where it belongs. */
function TaskLine({ task, hideProject, i = 0 }: { task: Task; hideProject?: boolean; i?: number }) {
  const s = useStore()
  const { t } = s
  const phone = useIsPhone()
  const setStatus = useSetStatus()
  const done = task.status === 'done'
  const proj = hideProject ? undefined : s.project(task.projectId)
  const signals = (
    <>
      <Prio priority={task.priority} />
      <Moved n={task.moveCount} />
    </>
  )
  return (
    <div className={`row ${done ? 'is-done' : ''} ${s.flash === task.id ? 'flash' : ''}`} style={{ '--i': i } as CSSProperties}>
      <button type="button" className="tickbox" aria-label={`${done ? t.reopen : t.markDone}: ${task.title}`} title={done ? t.reopen : t.markDone} onClick={() => setStatus(task, done ? 'doing' : 'done')}>
        <StatusGlyph status={task.status} />
      </button>
      <button type="button" className="row-b" onClick={() => s.openTask(task.id)}>
        <span className="row-t" dir="auto">
          {task.title}
        </span>
        <span className="row-m">
          {phone ? (
            <>
              <Due due={task.due} done={done} doneAt={task.doneAt} />
              {signals}
              <Cat id={task.categoryId} name={proj?.name} />
            </>
          ) : (
            <>
              <Cat id={task.categoryId} />
              {proj && (
                <span className="proj" dir="auto">
                  {proj.name}
                </span>
              )}
              {signals}
            </>
          )}
        </span>
      </button>
      {phone ? (
        <Avatars ids={everyone(task)} max={2} size={26} />
      ) : (
        <span className="row-e">
          <MiniFuse start={startDay(task.createdAt, task.due)} due={task.due} done={done} />
          <Avatars ids={everyone(task)} />
          <Due due={task.due} done={done} doneAt={task.doneAt} />
        </span>
      )}
    </div>
  )
}

export function Rows({ tasks, hideProject, limit }: { tasks: Task[]; hideProject?: boolean; limit?: number }) {
  const { t } = useStore()
  const [all, setAll] = useState(false)
  const shown = limit && !all ? tasks.slice(0, limit) : tasks
  return (
    <div className="rows">
      {shown.map((x, k) => (
        <TaskLine key={x.id} task={x} hideProject={hideProject} i={k} />
      ))}
      {shown.length < tasks.length && (
        <button type="button" className="more" onClick={() => setAll(true)}>
          {t.showMore(tasks.length - shown.length)}
        </button>
      )}
    </div>
  )
}

export function ListView({ tasks, sort, hideProject, empty }: { tasks: Task[]; sort: Sort; hideProject?: boolean; empty: React.ReactNode }) {
  const { t, today } = useStore()
  const groups = groupTasks(tasks, today, t, sort)
  if (!groups.length) return <>{empty}</>
  return (
    <div className="groups">
      {groups.map((g, k) => (
        <section key={g.key} className={`box a g-${g.key}`} style={{ '--i': k + 2 } as CSSProperties}>
          <h2 className="gh">
            {g.label} <span className="tnum">{g.tasks.length}</span>
          </h2>
          <Rows tasks={g.tasks} hideProject={hideProject} limit={g.key === 'done' ? 8 : undefined} />
        </section>
      ))}
    </div>
  )
}

function TaskCard({ task, i, hideProject, onDragState }: { task: Task; i: number; hideProject?: boolean; onDragState: (dragging: boolean) => void }) {
  const s = useStore()
  const done = task.status === 'done'
  const proj = hideProject ? undefined : s.project(task.projectId)
  return (
    <div
      className={`tcard a ${done ? 'is-done' : ''} ${s.flash === task.id ? 'flash' : ''}`}
      style={{ '--i': i } as CSSProperties}
      draggable
      onDragStart={(e) => {
        e.dataTransfer.effectAllowed = 'move'
        e.dataTransfer.setData('text/plain', task.id)
        const el = e.currentTarget
        onDragState(true)
        requestAnimationFrame(() => el.classList.add('lifted'))
      }}
      onDragEnd={(e) => {
        e.currentTarget.classList.remove('lifted')
        onDragState(false)
        document.querySelectorAll('.col.over').forEach((x) => x.classList.remove('over'))
      }}
    >
      <button type="button" className="tcard-b" onClick={() => s.openTask(task.id)}>
        <span className="tcard-m">
          <Cat id={task.categoryId} />
          <span className="grow" />
          <Moved n={task.moveCount} />
          <Prio priority={task.priority} />
        </span>
        <span className="tcard-t" dir="auto">
          {task.title}
        </span>
        {(proj || task.commentCount > 0 || task.checkTotal > 0) && (
          <span className="tcard-m">
            {proj && (
              <span className="proj" dir="auto">
                {proj.name}
              </span>
            )}
            <span className="grow" />
            {task.commentCount > 0 && (
              <span className="cnt tnum">
                <ChatCircle className="icon" />
                {task.commentCount}
              </span>
            )}
            {task.checkTotal > 0 && (
              <span className="cnt tnum">
                <CheckSquare className="icon" />
                <span dir="ltr">
                  {task.checkDone}/{task.checkTotal}
                </span>
              </span>
            )}
          </span>
        )}
      </button>
      <MiniFuse start={startDay(task.createdAt, task.due)} due={task.due} done={done} ticks={28} />
      <span className="tcard-f">
        <Due due={task.due} done={done} doneAt={task.doneAt} />
        <span className="grow" />
        <Avatars ids={everyone(task)} />
      </span>
    </div>
  )
}

const DONE_SHOWN = 6

export function Board({ tasks, sort, newDefaults, hideProject }: { tasks: Task[]; sort: Sort; newDefaults?: NewTaskDefaults; hideProject?: boolean }) {
  const s = useStore()
  const { t } = s
  const setStatus = useSetStatus()
  const [dragging, setDragging] = useState(false)
  const [allDone, setAllDone] = useState(false)

  const scrollNearEdge = (e: React.DragEvent<HTMLDivElement>) => {
    const el = e.currentTarget
    if (el.scrollWidth <= el.clientWidth) return
    const r = el.getBoundingClientRect()
    if (e.clientX < r.left + 72) el.scrollLeft -= 16
    else if (e.clientX > r.right - 72) el.scrollLeft += 16
  }

  return (
    <div className={`board ${dragging ? 'dragging' : ''}`} onDragOver={scrollNearEdge}>
      {STATUSES.map((st, ci) => {
        const items = tasks.filter((x) => x.status === st).sort(st === 'done' ? byDone : sorter(sort))
        const shown = st === 'done' && !allDone ? items.slice(0, DONE_SHOWN) : items
        return (
          <section
            key={st}
            className="col"
            onDragOver={(e) => {
              e.preventDefault()
              document.querySelectorAll('.col.over').forEach((x) => x !== e.currentTarget && x.classList.remove('over'))
              e.currentTarget.classList.add('over')
            }}
            onDragLeave={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget as Node)) e.currentTarget.classList.remove('over')
            }}
            onDrop={(e) => {
              e.preventDefault()
              e.currentTarget.classList.remove('over')
              setDragging(false)
              const task = tasks.find((x) => x.id === e.dataTransfer.getData('text/plain'))
              if (task) setStatus(task, st)
            }}
          >
            <h2 className="col-h a" style={{ '--i': ci + 2 } as CSSProperties}>
              <StatusGlyph status={st} />
              {t[st]} <span className="tnum">{items.length}</span>
              {st !== 'done' && (
                <button type="button" className="ico sm" onClick={() => s.openNewTask({ ...newDefaults, status: st })} aria-label={`${t.newTask}: ${t[st]}`} title={t.newTask}>
                  <Plus className="icon" weight="bold" />
                </button>
              )}
            </h2>
            {shown.map((x, k) => (
              <TaskCard key={x.id} task={x} i={ci + k + 3} hideProject={hideProject} onDragState={setDragging} />
            ))}
            {!items.length && (
              <div className="slot a" style={{ '--i': ci + 3 } as CSSProperties}>
                {dragging ? t.dropHere : t.empty}
              </div>
            )}
            {shown.length < items.length && (
              <button type="button" className="more" onClick={() => setAllDone(true)}>
                {t.showMore(items.length - shown.length)}
              </button>
            )}
          </section>
        )
      })}
    </div>
  )
}

function CalTask({ task }: { task: Task }) {
  const s = useStore()
  const kind = dueState(task.due, task.status === 'done', s.today).kind
  const c = s.category(task.categoryId)
  return (
    <button type="button" className={`ev ${kind}`} title={task.title} onClick={() => s.openTask(task.id)}>
      <i style={{ background: TONE[c?.tone ?? 'grey'][2] }} />
      <span dir="auto">{task.title}</span>
    </button>
  )
}
function CalProject({ project }: { project: Project }) {
  const nav = useNavigate()
  return (
    <button type="button" className="ev proj" title={project.name} onClick={() => nav(`/projects/${project.id}`)}>
      <FlagBanner className="icon" weight="fill" />
      <span dir="auto">{project.name}</span>
    </button>
  )
}

function DayCell({ day, out, tasks, projects, newDefaults }: { day: string; out: boolean; tasks: Task[]; projects: Project[]; newDefaults?: NewTaskDefaults }) {
  const { t, lang, today, openNewTask } = useStore()
  const { open, setOpen, btn, close, render } = usePopover()
  const items = [...projects.map((p) => <CalProject key={p.id} project={p} />), ...tasks.map((x) => <CalTask key={x.id} task={x} />)]
  const room = items.length > 3 ? 2 : 3
  const wd = fromDay(day).getDay()
  return (
    <div className={`cd ${out ? 'out' : ''} ${day === today ? 'today' : day < today ? 'past' : ''} ${wd === 5 || wd === 6 ? 'we' : ''}`}>
      <div className="cd-h">
        <span className="tnum">{fromDay(day).getDate()}</span>
        {day >= today && (
          <button type="button" className="ico sm" onClick={() => openNewTask({ ...newDefaults, due: day })} aria-label={`${t.newTask}: ${fmtLong(lang, day)}`} title={t.newTask}>
            <Plus className="icon" weight="bold" />
          </button>
        )}
      </div>
      {items.slice(0, room)}
      {items.length > room && (
        <button type="button" ref={btn} className="ev rest tnum" aria-expanded={open} onClick={() => setOpen(!open)}>
          {t.nMore(items.length - room)}
        </button>
      )}
      {render(
        <div className="cd-pop" onClick={() => close(false)}>
          <b className="tnum">{fmtLong(lang, day)}</b>
          {items}
        </div>,
        'dialog',
        'pad',
      )}
    </div>
  )
}

export function CalendarView({ tasks, projects = [], newDefaults }: { tasks: Task[]; projects?: Project[]; newDefaults?: NewTaskDefaults }) {
  const s = useStore()
  const { t, lang, today } = s
  const phone = useIsPhone()
  const [month, setMonth] = useState(() => firstOf(fromDay(today)))
  const [picked, setPicked] = useState(today)
  const cells = monthCells(month, lang)
  const on = (day: string) => tasks.filter((x) => x.due === day).sort((a, b) => Number(a.status === 'done') - Number(b.status === 'done') || byDue(a, b))
  const projOn = (day: string) => projects.filter((p) => p.due === day && p.status !== 'done')

  const head = (
    <div className="cal-h">
      <h2>{fmtMonth(lang, month)}</h2>
      <button type="button" className="ico" onClick={() => setMonth(firstOf(month, -1))} aria-label={t.prev} title={t.prev}>
        <CaretLeft className="icon flip" weight="bold" />
      </button>
      <button type="button" className="ico" onClick={() => setMonth(firstOf(month, 1))} aria-label={t.next} title={t.next}>
        <CaretRight className="icon flip" weight="bold" />
      </button>
      <span className="grow" />
      <button
        type="button"
        className="btn quiet sm"
        onClick={() => {
          setMonth(firstOf(fromDay(today)))
          setPicked(today)
        }}
      >
        {t.todayBtn}
      </button>
    </div>
  )

  if (phone) {
    const dayTasks = on(picked)
    const dayProjects = projOn(picked)
    return (
      <>
        <section className="box cal-p a" style={{ '--i': 2 } as CSSProperties}>
          {head}
          <div className="cal-pg">
            {weekOf(lang, t.wdS).map((w) => (
              <span key={w}>{w}</span>
            ))}
            {cells.map((x) => {
              const d = toDay(x)
              const list = on(d)
              return (
                <button key={d} type="button" className={`${x.getMonth() !== month.getMonth() ? 'out' : ''} ${d === today ? 'today' : ''}`} aria-pressed={d === picked} aria-label={`${fmtLong(lang, d)}: ${list.length}`} onClick={() => setPicked(d)}>
                  <b className="tnum">{x.getDate()}</b>
                  <span>
                    {projOn(d).length > 0 && <i className="proj" />}
                    {list.slice(0, 4).map((y) => (
                      <i key={y.id} className={dueState(y.due, y.status === 'done', today).kind} />
                    ))}
                  </span>
                </button>
              )
            })}
          </div>
        </section>
        <section className="box a" style={{ '--i': 3 } as CSSProperties}>
          <h2 className="gh">
            {fmtLong(lang, picked)}
            {picked >= today && (
              <button type="button" className="ico sm end" onClick={() => s.openNewTask({ ...newDefaults, due: picked })} aria-label={t.newTask}>
                <Plus className="icon" weight="bold" />
              </button>
            )}
          </h2>
          {dayProjects.length > 0 && (
            <div className="cd-pop flat">
              {dayProjects.map((p) => (
                <CalProject key={p.id} project={p} />
              ))}
            </div>
          )}
          {dayTasks.length ? <Rows key={picked} tasks={dayTasks} /> : !dayProjects.length && <p className="none">{t.nothingDay}</p>}
        </section>
      </>
    )
  }

  return (
    <section className="box cal a" style={{ '--i': 2 } as CSSProperties}>
      {head}
      <div className="cal-w">
        {weekOf(lang, t.wd).map((w) => (
          <span key={w}>{w}</span>
        ))}
      </div>
      <div className="cal-g">
        {cells.map((x) => {
          const d = toDay(x)
          return <DayCell key={d} day={d} out={x.getMonth() !== month.getMonth()} tasks={on(d)} projects={projOn(d)} newDefaults={newDefaults} />
        })}
      </div>
    </section>
  )
}

export function TaskEmpty({ filtered, onClear, newDefaults }: { filtered: boolean; onClear: () => void; newDefaults?: NewTaskDefaults }) {
  const { t, openNewTask } = useStore()
  return filtered ? (
    <Empty
      action={
        <button type="button" className="btn sm" onClick={onClear}>
          {t.clearFilters}
        </button>
      }
    >
      {t.noMatch}
    </Empty>
  ) : (
    <Empty
      action={
        <button type="button" className="btn primary sm" onClick={() => openNewTask(newDefaults)}>
          <Plus className="icon" weight="bold" />
          {t.newTask}
        </button>
      }
    >
      {t.noTasks}
    </Empty>
  )
}

/** Days around today, for charts that need both sides. */
export const span = (today: string, before: number, after: number) => Array.from({ length: before + 1 + after }, (_, k) => addDays(today, k - before))
