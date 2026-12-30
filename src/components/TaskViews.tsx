import { CaretLeft, CaretRight, ChatCircleDots, Check, CheckSquare, Flag, FlagBanner, FolderSimple, Plus } from '@phosphor-icons/react'
import { useState, type CSSProperties, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { dueState, fromDay, toDay } from '../../shared/dates'
import type { Priority, Project, Task, TaskDetail, TaskStatus } from '../../shared/types'
import type { Dict } from '../i18n'
import { api, errCode } from '../lib/api'
import { fmtLong, fmtMonth, weekOf } from '../lib/format'
import { useIsPhone } from '../lib/hooks'
import { useStore, type NewTaskDefaults } from '../store'
import { firstOf, monthCells, usePopover } from './Pickers'
import { Avatars, CatDot, DateChip, Empty, everyone, Moved, PRIO_RANK, STATUSES, Tag, TONE } from './ui'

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
function groupTasks(tasks: Task[], today: string, t: Dict, sort: Sort) {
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

/** The circle that finishes a task without opening it. */
function Tick({ task }: { task: Task }) {
  const { t } = useStore()
  const setStatus = useSetStatus()
  const done = task.status === 'done'
  const label = done ? t.reopen : t.markDone
  return (
    <button
      type="button"
      className={`tickbox ${done ? 'on' : ''}`}
      aria-label={`${label}: ${task.title}`}
      title={label}
      onClick={(e) => {
        e.stopPropagation()
        setStatus(task, done ? 'doing' : 'done')
      }}
    >
      <i>
        <Check className="icon" weight="bold" />
      </i>
    </button>
  )
}

/** Only a high priority speaks up. */
function Prio({ priority }: { priority: Priority }) {
  const { t } = useStore()
  if (priority !== 'high') return null
  return (
    <span className="hot" title={`${t.priority}: ${t.high}`} aria-label={`${t.priority}: ${t.high}`}>
      <Flag className="icon" weight="fill" />
    </span>
  )
}

function ProjectLabel({ id }: { id: string | null }) {
  const { project } = useStore()
  const p = project(id)
  if (!p) return null
  return (
    <span className="card-p" title={p.name}>
      <FolderSimple className="icon" />
      <span dir="auto">{p.name}</span>
    </span>
  )
}

/** One task as a row: used by the overview, the phone's list and the phone's calendar. */
export function TaskRow({ task, i = 0, hideProject }: { task: Task; i?: number; hideProject?: boolean }) {
  const s = useStore()
  const phone = useIsPhone()
  const done = task.status === 'done'
  const proj = hideProject ? undefined : s.project(task.projectId)
  const date = <DateChip due={task.due} done={done} doneAt={task.doneAt} />
  const people = <Avatars ids={everyone(task)} max={phone ? 2 : 3} size={phone ? 26 : undefined} />
  return (
    <div className={`drow ${done ? 'is-done' : ''} ${s.flash === task.id ? 'flash' : ''}`} style={{ '--i': i } as CSSProperties}>
      <Tick task={task} />
      <button type="button" className="drow-b" onClick={() => s.openTask(task.id)}>
        <span className="t" dir="auto">
          {task.title}
        </span>
        <span className="m">
          {phone && date}
          <CatDot id={task.categoryId} name={proj?.name} />
          <Prio priority={task.priority} />
          <Moved n={task.moveCount} />
          {phone && people}
        </span>
      </button>
      {!phone && people}
      {!phone && date}
    </div>
  )
}

export function Rows({ tasks, hideProject, limit, swap }: { tasks: Task[]; hideProject?: boolean; limit?: number; swap?: boolean }) {
  const { t } = useStore()
  const [all, setAll] = useState(false)
  const shown = limit && !all ? tasks.slice(0, limit) : tasks
  return (
    <div className={`dlist ${swap ? 'swap' : ''}`}>
      {shown.map((x, k) => (
        <TaskRow key={x.id} task={x} hideProject={hideProject} i={k} />
      ))}
      {shown.length < tasks.length && (
        <button type="button" className="more" onClick={() => setAll(true)}>
          {t.showMore(tasks.length - shown.length)}
        </button>
      )}
    </div>
  )
}

/** The list: a table on a desktop, grouped rows on a phone. */
export function ListView({ tasks, sort, hideProject }: { tasks: Task[]; sort: Sort; hideProject?: boolean }) {
  const s = useStore()
  const { t } = s
  const phone = useIsPhone()
  const [allDone, setAllDone] = useState(false)
  const groups = groupTasks(tasks, s.today, t, sort)

  if (phone)
    return (
      <div className="groups">
        {groups.map((g, k) => (
          <section key={g.key} className="a" style={{ '--i': k + 2 } as CSSProperties}>
            <h2 className={`gh ${g.key}`}>
              {g.label} <span className="tnum">({g.tasks.length})</span>
            </h2>
            <Rows tasks={g.tasks} hideProject={hideProject} limit={g.key === 'done' ? DONE_SHOWN : undefined} />
          </section>
        ))}
      </div>
    )

  return (
    <div className="tablewrap a" style={{ '--i': 2 } as CSSProperties}>
      <table>
        <thead>
          <tr>
            <th>{t.title}</th>
            <th>{t.category}</th>
            <th>{t.assignee}</th>
            <th>{t.status}</th>
            <th>{t.deadline}</th>
          </tr>
        </thead>
        {groups.map((g) => {
          const shown = g.key === 'done' && !allDone ? g.tasks.slice(0, DONE_SHOWN) : g.tasks
          return (
            <tbody key={g.key}>
              <tr className={`grp ${g.key}`}>
                <td colSpan={5}>
                  {g.label} <span className="tnum">({g.tasks.length})</span>
                </td>
              </tr>
              {shown.map((x) => {
                const st = STATUSES.find((y) => y.id === x.status)!
                return (
                  <tr key={x.id} data-open className={`${x.status === 'done' ? 'is-done' : ''} ${s.flash === x.id ? 'flash' : ''}`} onClick={() => s.openTask(x.id)}>
                    <td className="t">
                      <span className="tt">
                        <Tick task={x} />
                        <span className="tt-b">
                          <span className="tt-t">
                            <button type="button" dir="auto">
                              {x.title}
                            </button>
                            <Prio priority={x.priority} />
                            <Moved n={x.moveCount} />
                          </span>
                          {!hideProject && <ProjectLabel id={x.projectId} />}
                        </span>
                      </span>
                    </td>
                    <td>
                      <Tag categoryId={x.categoryId} />
                    </td>
                    <td>
                      <Avatars ids={everyone(x)} />
                    </td>
                    <td>
                      <span className="st">
                        <i style={{ background: st.color }} />
                        {t[st.id]}
                      </span>
                    </td>
                    <td>
                      <DateChip due={x.due} done={x.status === 'done'} doneAt={x.doneAt} />
                    </td>
                  </tr>
                )
              })}
              {shown.length < g.tasks.length && (
                <tr>
                  <td colSpan={5} className="more-c">
                    <button type="button" className="more" onClick={() => setAllDone(true)}>
                      {t.showMore(g.tasks.length - shown.length)}
                    </button>
                  </td>
                </tr>
              )}
            </tbody>
          )
        })}
      </table>
    </div>
  )
}

function Card({ task, i, hideProject, onDragState }: { task: Task; i: number; hideProject?: boolean; onDragState: (dragging: boolean) => void }) {
  const s = useStore()
  const { t } = s
  const done = task.status === 'done'
  return (
    <div
      className={`card a ${done ? 'is-done' : ''} ${s.flash === task.id ? 'flash' : ''}`}
      style={{ '--i': i } as CSSProperties}
      draggable
      onDragStart={(e) => {
        e.dataTransfer.effectAllowed = 'move'
        e.dataTransfer.setData('text/plain', task.id)
        const el = e.currentTarget
        onDragState(true)
        requestAnimationFrame(() => el.classList.add('dragging'))
      }}
      onDragEnd={(e) => {
        e.currentTarget.classList.remove('dragging')
        onDragState(false)
        document.querySelectorAll('.col.over').forEach((x) => x.classList.remove('over'))
      }}
    >
      <button type="button" className="cb" onClick={() => s.openTask(task.id)}>
        <span className="ct" dir="auto">
          {task.title}
        </span>
        {task.description && (
          <span className="cd" dir="auto">
            {task.description}
          </span>
        )}
        <span className="card-meta">
          <CatDot id={task.categoryId} />
          {!hideProject && <ProjectLabel id={task.projectId} />}
        </span>
        <span className="crow">
          <DateChip due={task.due} done={done} doneAt={task.doneAt} />
          <Moved n={task.moveCount} />
        </span>
      </button>
      <div className="cf">
        <Avatars ids={everyone(task)} />
        <span className="counts">
          <Prio priority={task.priority} />
          {task.commentCount > 0 && (
            <span title={t.activity}>
              <ChatCircleDots className="icon" />
              <span className="tnum">{task.commentCount}</span>
            </span>
          )}
          {task.checkTotal > 0 && (
            <span title={t.checklist}>
              <CheckSquare className="icon" />
              <span className="tnum" dir="ltr">
                {task.checkDone}/{task.checkTotal}
              </span>
            </span>
          )}
        </span>
      </div>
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
      {STATUSES.map(({ id: st }, ci) => {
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
              {t[st]} <span className="n tnum">({items.length})</span>
              {st !== 'done' && (
                <button type="button" className="add" onClick={() => s.openNewTask({ ...newDefaults, status: st })} aria-label={`${t.newTask}: ${t[st]}`} title={t.newTask}>
                  <Plus className="icon" weight="bold" />
                </button>
              )}
            </h2>
            {shown.map((x, k) => (
              <Card key={x.id} task={x} i={ci + k + 3} hideProject={hideProject} onDragState={setDragging} />
            ))}
            {!items.length && (
              <div className="empty a" style={{ '--i': ci + 3 } as CSSProperties}>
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
  const [bg, fg] = TONE[s.category(task.categoryId)?.tone ?? 'grey']
  return (
    <button type="button" className={`ev ${kind}`} style={{ background: bg, color: fg }} title={task.title} onClick={() => s.openTask(task.id)}>
      <span dir="auto">{task.title}</span>
    </button>
  )
}

/** A project's deadline: the dark one among the pastel tasks. */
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
  return (
    <div className={`cell ${out ? 'out' : ''} ${day === today ? 'today' : ''}`}>
      <div className="cell-h">
        <span className="num tnum">{fromDay(day).getDate()}</span>
        {day >= today && (
          <button type="button" className="ibtn sm" onClick={() => openNewTask({ ...newDefaults, due: day })} aria-label={`${t.newTask}: ${fmtLong(lang, day)}`} title={t.newTask}>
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
        <div className="cell-pop" onClick={() => close(false)}>
          <b className="tnum">{fmtLong(lang, day)}</b>
          {items}
        </div>,
        'dialog',
        'pad',
      )}
    </div>
  )
}

export function CalendarView({ tasks, projects = [], newDefaults, hideProject }: { tasks: Task[]; projects?: Project[]; newDefaults?: NewTaskDefaults; hideProject?: boolean }) {
  const s = useStore()
  const { t, lang, today } = s
  const phone = useIsPhone()
  const [month, setMonth] = useState(() => firstOf(fromDay(today)))
  const [picked, setPicked] = useState(today)
  const cells = monthCells(month, lang)
  const on = (day: string) => tasks.filter((x) => x.due === day).sort((a, b) => Number(a.status === 'done') - Number(b.status === 'done') || byDue(a, b))
  const projOn = (day: string) => projects.filter((p) => p.due === day && p.status !== 'done')

  const head = (
    <div className="calh">
      <button type="button" className="sqbtn" onClick={() => setMonth(firstOf(month, -1))} aria-label={t.prev} title={t.prev}>
        <CaretLeft className="icon flip" weight="bold" />
      </button>
      <h2>{fmtMonth(lang, month)}</h2>
      <button type="button" className="sqbtn" onClick={() => setMonth(firstOf(month, 1))} aria-label={t.next} title={t.next}>
        <CaretRight className="icon flip" weight="bold" />
      </button>
      <span className="grow" />
      <button
        type="button"
        className="pillbtn sm line"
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
        <section className="panel a" style={{ '--i': 2 } as CSSProperties}>
          {head}
          <div className="mcal">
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
                    {list.slice(0, 3).map((y) => (
                      <i key={y.id} style={{ background: dueState(y.due, y.status === 'done', today).kind === 'late' ? 'var(--late)' : TONE[s.category(y.categoryId)?.tone ?? 'grey'][2] }} />
                    ))}
                  </span>
                </button>
              )
            })}
          </div>
        </section>
        <section className="panel a" style={{ '--i': 3 } as CSSProperties}>
          <div className="panel-h">
            <h2>{fmtLong(lang, picked)}</h2>
            <span className="grow" />
            {picked >= today && (
              <button type="button" className="sqbtn" onClick={() => s.openNewTask({ ...newDefaults, due: picked })} aria-label={t.addHere} title={t.addHere}>
                <Plus className="icon" weight="bold" />
              </button>
            )}
          </div>
          {dayProjects.length > 0 && (
            <div className="cell-pop flat">
              {dayProjects.map((p) => (
                <CalProject key={p.id} project={p} />
              ))}
            </div>
          )}
          {dayTasks.length ? <Rows key={picked} tasks={dayTasks} hideProject={hideProject} swap /> : !dayProjects.length && <p className="nothing">{t.nothingDay}</p>}
        </section>
      </>
    )
  }

  return (
    <section className="panel a" style={{ '--i': 2 } as CSSProperties}>
      {head}
      <div className="cal">
        {weekOf(lang, t.wd).map((w) => (
          <div key={w} className="wd">
            {w}
          </div>
        ))}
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
  const button: ReactNode = filtered ? (
    <button type="button" className="pillbtn sm" onClick={onClear}>
      {t.clearFilters}
    </button>
  ) : (
    <button type="button" className="pillbtn accent sm" onClick={() => openNewTask(newDefaults)}>
      <Plus className="icon" weight="bold" />
      {t.newTask}
    </button>
  )
  return <Empty action={button}>{filtered ? t.noMatch : t.noTasks}</Empty>
}
