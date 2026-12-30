import { CaretLeft, CaretRight, ChatCircleDots, CheckSquare, Flag, FolderSimple, Plus } from '@phosphor-icons/react'
import { useState } from 'react'
import { dueState, fromDay, toDay } from '../../shared/dates'
import type { Task, TaskDetail, TaskStatus } from '../../shared/types'
import { api, errCode } from '../lib/api'
import { fmtMonth } from '../lib/format'
import { useStore } from '../store'
import { Avatars, DateChip, Moved, PRIO_RANK, STATUSES, statusName, Tag, TONE } from './ui'

export type Sort = 'due' | 'prio' | 'new'

export const sorter = (sort: Sort) =>
  sort === 'prio'
    ? (a: Task, b: Task) => PRIO_RANK[b.priority] - PRIO_RANK[a.priority] || a.due.localeCompare(b.due)
    : sort === 'new'
      ? (a: Task, b: Task) => b.createdAt - a.createdAt
      : (a: Task, b: Task) => a.due.localeCompare(b.due)

function ProjectLabel({ id }: { id: string | null }) {
  const { project } = useStore()
  const p = project(id)
  if (!p) return null
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: 'var(--muted)', fontSize: 13, minWidth: 0 }}>
      <FolderSimple className="icon" style={{ width: 15, height: 15 }} />
      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.name}</span>
    </span>
  )
}

function Card({
  task,
  i,
  hideProject,
  onDragState,
}: {
  task: Task
  i: number
  hideProject?: boolean
  onDragState?: (dragging: boolean) => void
}) {
  const s = useStore()
  const cat = s.category(task.categoryId)
  return (
    <button
      className={`card a ${s.flash === task.id ? 'flash' : ''}`}
      style={{ '--i': i } as React.CSSProperties}
      draggable
      onDragStart={(e) => {
        e.dataTransfer.effectAllowed = 'move'
        e.dataTransfer.setData('text/plain', task.id)
        const el = e.currentTarget
        onDragState?.(true)
        requestAnimationFrame(() => el.classList.add('dragging'))
      }}
      onDragEnd={(e) => {
        e.currentTarget.classList.remove('dragging')
        onDragState?.(false)
        document.querySelectorAll('.col.over').forEach((x) => x.classList.remove('over'))
      }}
      onClick={() => s.openTask(task.id)}
    >
      <span className="cb">
        <span className="ct">{task.title}</span>
        {task.description && <span className="cd">{task.description}</span>}
        <span className="card-meta">
          {cat && (
            <span className="card-cat">
              <i style={{ background: TONE[cat.tone][2] }} />
              <span>{cat.name}</span>
            </span>
          )}
          {!hideProject && <ProjectLabel id={task.projectId} />}
        </span>
        <span className="crow">
          <DateChip due={task.due} done={task.status === 'done'} />
          <Moved n={task.moveCount} />
        </span>
      </span>
      <span className="cf">
        <Avatars ids={[task.assigneeId, ...task.memberIds]} />
        <span className="counts">
          {task.priority === 'high' && (
            <span style={{ color: 'var(--late)' }} title={s.t.high} aria-label={s.t.high}>
              <Flag className="icon" weight="fill" />
            </span>
          )}
          <span>
            <ChatCircleDots className="icon" />
            <span className="tnum">{task.commentCount}</span>
          </span>
          {task.checkTotal > 0 && (
            <span>
              <CheckSquare className="icon" />
              <span className="tnum">
                {task.checkDone}/{task.checkTotal}
              </span>
            </span>
          )}
        </span>
      </span>
    </button>
  )
}

export function useSetStatus() {
  const s = useStore()
  return async (task: Task, status: TaskStatus) => {
    if (task.status === status) return
    if (status === 'done') {
      s.startCompleteTask(task)
      return undefined
    }
    try {
      const r = await api<{ task: TaskDetail }>(`/tasks/${task.id}`, { method: 'PATCH', body: { status } })
      s.putTask(r.task)
      s.setFlash(task.id)
      s.toast(s.t.tStatus(statusName(s.t, status)))
      return r.task
    } catch (e) {
      s.toast(s.t.errors[errCode(e)])
    }
  }
}

export function Board({ tasks, sort, newDefaults, hideProject }: { tasks: Task[]; sort: Sort; newDefaults?: { projectId?: string }; hideProject?: boolean }) {
  const s = useStore()
  const setStatus = useSetStatus()
  const srt = sorter(sort)
  const [dragging, setDragging] = useState(false)

  const onBoardDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    const el = e.currentTarget
    if (el.scrollWidth <= el.clientWidth) return
    const rect = el.getBoundingClientRect()
    const edge = 72
    if (e.clientX < rect.left + edge) el.scrollLeft -= 16
    else if (e.clientX > rect.right - edge) el.scrollLeft += 16
  }

  return (
    <div className={`board ${dragging ? 'dragging' : ''}`} onDragOver={onBoardDragOver}>
      {STATUSES.map((st, ci) => {
        const items = tasks.filter((x) => x.status === st.id).sort(srt)
        return (
          <div
            key={st.id}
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
              if (task) setStatus(task, st.id)
            }}
          >
            <div className="col-h a" style={{ '--i': ci + 2 } as React.CSSProperties}>
              {s.t[st.key]} <span className="n tnum">({items.length})</span>
              {st.id === 'todo' && (
                <button className="add" onClick={() => s.openNewTask({ ...newDefaults })} aria-label={s.t.newTask}>
                  <Plus className="icon" weight="bold" />
                </button>
              )}
            </div>
            {items.length ? (
              items.map((x, k) => <Card key={x.id} task={x} i={ci + k + 3} hideProject={hideProject} onDragState={setDragging} />)
            ) : (
              <div className="empty a" style={{ '--i': ci + 3 } as React.CSSProperties}>
                {s.t.empty}
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}

export function ListView({ tasks, sort }: { tasks: Task[]; sort: Sort }) {
  const s = useStore()
  const { t } = s
  const srt = sorter(sort)
  const groups: [string, string][] = [
    ['late', t.lateList],
    ['today', t.dToday],
    ['soon', t.week],
    ['later', t.later],
    ['done', t.done],
  ]
  if (!tasks.length) return <div className="empty a">{t.noTasks}</div>
  return (
    <div className="tablewrap a" style={{ '--i': 2 } as React.CSSProperties}>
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
        <tbody>
          {groups.map(([k, label]) => {
            const rows = tasks.filter((x) => dueState(x.due, x.status === 'done', s.today).kind === k).sort(srt)
            if (!rows.length) return null
            return [
              <tr className="grp" key={k}>
                <td colSpan={5} style={k === 'late' ? { color: 'var(--late)' } : undefined}>
                  {label} <span className="tnum" style={{ color: 'var(--muted)' }}>({rows.length})</span>
                </td>
              </tr>,
              ...rows.map((x) => {
                const st = STATUSES.find((y) => y.id === x.status)!
                return (
                  <tr key={x.id} data-open onClick={() => s.openTask(x.id)}>
                    <td className="t">
                      {x.title} <Moved n={x.moveCount} />
                      {x.projectId && (
                        <div>
                          <ProjectLabel id={x.projectId} />
                        </div>
                      )}
                    </td>
                    <td>
                      <Tag categoryId={x.categoryId} />
                    </td>
                    <td>
                      <Avatars ids={[x.assigneeId, ...x.memberIds]} />
                    </td>
                    <td>
                      <span className="st">
                        <i style={{ background: st.color }} />
                        {t[st.key]}
                      </span>
                    </td>
                    <td>
                      <DateChip due={x.due} done={x.status === 'done'} />
                    </td>
                  </tr>
                )
              }),
            ]
          })}
        </tbody>
      </table>
    </div>
  )
}

/** Phone layout of the list: cards grouped the same way. */
export function PhoneList({ tasks, sort }: { tasks: Task[]; sort: Sort }) {
  const s = useStore()
  const srt = sorter(sort)
  if (!tasks.length) return <div className="empty a">{s.t.noTasks}</div>
  return (
    <div className="dlist">
      {[...tasks].sort(srt).map((x, k) => (
        <TaskRow key={x.id} task={x} i={k} />
      ))}
    </div>
  )
}

export function TaskRow({ task, i }: { task: Task; i: number }) {
  const s = useStore()
  const c = s.category(task.categoryId)
  return (
    <button className="drow" style={{ '--i': i } as React.CSSProperties} onClick={() => s.openTask(task.id)}>
      <span style={{ minWidth: 0 }}>
        <span className="t">{task.title}</span>
        <span className="m">
          {c && <span className="sw" style={{ background: TONE[c.tone][2] }} />}
          {s.project(task.projectId)?.name ?? c?.name}
          <Moved n={task.moveCount} />
        </span>
      </span>
      <Avatars ids={[task.assigneeId, ...task.memberIds]} ring="var(--card-2)" />
      <DateChip due={task.due} done={task.status === 'done'} />
    </button>
  )
}

export function CalendarView({ tasks }: { tasks: Task[] }) {
  const s = useStore()
  const { t, lang, today } = s
  const now = fromDay(today)
  const [month, setMonth] = useState(new Date(now.getFullYear(), now.getMonth(), 1))
  const start = new Date(month)
  start.setDate(1 - ((month.getDay() + 6) % 7))
  const cells: Date[] = []
  for (let i = 0; i < 42; i++) {
    const x = new Date(start)
    x.setDate(start.getDate() + i)
    if (i >= 35 && x.getMonth() !== month.getMonth()) break
    cells.push(x)
  }
  return (
    <section className="panel a" style={{ '--i': 2 } as React.CSSProperties}>
      <div className="calh">
        <button className="sqbtn" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))} aria-label={t.prev}>
          <CaretLeft className="icon flip" weight="bold" />
        </button>
        <h2>{fmtMonth(lang, month)}</h2>
        <button className="sqbtn" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))} aria-label={t.next}>
          <CaretRight className="icon flip" weight="bold" />
        </button>
        <div style={{ flex: 1 }} />
        <button className="pillbtn sm line" onClick={() => setMonth(new Date(now.getFullYear(), now.getMonth(), 1))}>
          {t.todayBtn}
        </button>
      </div>
      <div className="cal">
        {t.wd.map((w) => (
          <div key={w} className="wd">
            {w}
          </div>
        ))}
        {cells.map((x) => {
          const d = toDay(x)
          const items = tasks.filter((y) => y.due === d).sort((a, b) => Number(a.status === 'done') - Number(b.status === 'done'))
          return (
            <div key={d} className={`cell ${x.getMonth() !== month.getMonth() ? 'out' : ''} ${d === today ? 'today' : ''}`}>
              <span className="num tnum">{x.getDate()}</span>
              {items.slice(0, 3).map((y) => {
                const k = dueState(y.due, y.status === 'done', today).kind
                const c = s.category(y.categoryId)
                const [bg, fg] = TONE[c?.tone ?? 'grey']
                return (
                  <button
                    key={y.id}
                    className={`ev ${k === 'late' ? 'late' : ''} ${k === 'done' ? 'done' : ''}`}
                    style={{ background: bg, color: fg }}
                    title={y.title}
                    onClick={() => s.openTask(y.id)}
                  >
                    {y.title}
                  </button>
                )
              })}
              {items.length > 3 && <span className="tnum" style={{ fontSize: 12, color: 'var(--muted)' }}>+{items.length - 3}</span>}
            </div>
          )
        })}
      </div>
    </section>
  )
}
