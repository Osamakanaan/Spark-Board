import { CaretLeft, Plus } from '@phosphor-icons/react'
import { useEffect, useMemo, useState, type CSSProperties } from 'react'
import { Link, useParams } from 'react-router-dom'
import { addDays, daysBetween, dueState, fromDay } from '../../shared/dates'
import type { Project, ProjectDetail, ProjectStatus, Task } from '../../shared/types'
import { Dial, Fuse, startDay, type Mark } from '../components/Fuse'
import { EditText } from '../components/Grow'
import { DueBox, Log, MoveDeadlineForm } from '../components/MoveDeadline'
import { Dropdown, PeoplePicker } from '../components/Pickers'
import { PageHead } from '../components/Shell'
import { applyFilters, isFiltered, ModeSeg, NO_FILTERS, Toolbar, useMode, type Filters } from '../components/TaskHead'
import { Board, CalendarView, ListView, TaskEmpty } from '../components/TaskViews'
import { Avatars, Due, Empty, Moved, PROJECT_STATUS, projectStatusName, Skeleton, Spark } from '../components/ui'
import { api, errCode } from '../lib/api'
import { fmtMonthName } from '../lib/format'
import { useIsPhone } from '../lib/hooks'
import { useStore } from '../store'

const progress = (p: Project) => (p.taskCount ? p.doneCount / p.taskCount : p.status === 'done' ? 1 : 0)

/** The project's tasks as tall ticks on its fuse. */
const marksOf = (tasks: Task[], id: string, today: string): Mark[] =>
  tasks
    .filter((x) => x.projectId === id)
    .map((x) => {
      const k = dueState(x.due, x.status === 'done', today).kind
      return { day: x.due, state: k === 'soon' || k === 'later' ? 'open' : k, label: x.title }
    })

function Meta({ p }: { p: Project }) {
  const { t } = useStore()
  return (
    <small className="tnum">
      {t.tasksDone(p.doneCount, p.taskCount)}
      {p.status !== 'done' && p.lateCount > 0 && <em> · {t.lateTasks(p.lateCount)}</em>}
    </small>
  )
}

/** Every project on one time scale: how long each one is, how much of it is gone, what is due inside it. */
function Lanes({ list }: { list: Project[] }) {
  const s = useStore()
  const { t, lang, today } = s
  const live = list.filter((p) => p.status !== 'done')
  const starts = live.map((p) => startDay(p.createdAt, p.due)).sort()
  const ends = live.map((p) => p.due).sort()
  // A very old or very distant project does not get to squeeze the others.
  const from = [starts[0] ?? today, addDays(today, -35)].sort()[1]
  const to = [[ends[ends.length - 1] ?? today, addDays(today, 21)].sort()[1], addDays(today, 120)].sort()[0]
  const days = daysBetween(from, to) + 1
  const pct = (d: string) => ((daysBetween(from, d) + 0.5) / days) * 100
  const now = pct(today)
  const firsts = Array.from({ length: days }, (_, k) => addDays(from, k)).filter((d) => d === from || fromDay(d).getDate() === 1)
  const months = firsts
    .map((d, k) => {
      const a = pct(d)
      const b = k + 1 < firsts.length ? pct(firsts[k + 1]) : 100
      // A name that would sit under the spark moves to the roomier side of it.
      const mid = (a + b) / 2
      const at = Math.abs(mid - now) > 6 ? mid : now - a > b - now ? now - 7 : now + 7
      return { d, at, wide: b - a }
    })
    .filter((m) => m.wide > 9)
  return (
    <section className="box lanes a" style={{ '--i': 2, '--p': `${now}%` } as CSSProperties}>
      {live.length > 0 && (
        <div className="lane axis" aria-hidden="true">
          <span />
          <span className="lane-t">
            {months.map((m) => (
              <small key={m.d} style={{ insetInlineStart: `${m.at}%` }}>
                {fmtMonthName(lang, m.d)}
              </small>
            ))}
            <Spark />
          </span>
          <span />
        </div>
      )}
      {list.map((p) => {
        const done = p.status === 'done'
        return (
          <Link key={p.id} to={`/projects/${p.id}`} className={`lane st-${p.status}`}>
            <span className="lane-n">
              <Dial value={progress(p)} size={42} tone={done ? 'done' : p.status !== 'active' ? 'idle' : p.due < today ? 'late' : ''} />
              <span>
                <b dir="auto">{p.name}</b>
                <span>
                  {p.status !== 'active' && p.status !== 'done' && <i className="st">{projectStatusName(t, p.status)}</i>}
                  <Meta p={p} />
                </span>
              </span>
            </span>
            <span className="lane-t">{!done && <Fuse labels={false} start={startDay(p.createdAt, p.due)} due={p.due} axis={{ from, to }} marks={marksOf(s.tasks, p.id, today)} />}</span>
            <span className="lane-e">
              <Moved n={p.moveCount} />
              <Avatars ids={[...p.leadIds, ...p.memberIds]} />
              <Due due={p.due} done={done} doneAt={p.doneAt} masc />
            </span>
          </Link>
        )
      })}
    </section>
  )
}

function PhoneProjects({ list }: { list: Project[] }) {
  const s = useStore()
  const { t, today } = s
  return (
    <section className="box a" style={{ '--i': 2 } as CSSProperties}>
      <div className="rows">
        {list.map((p) => {
          const done = p.status === 'done'
          return (
            <Link key={p.id} to={`/projects/${p.id}`} className={`pcard st-${p.status}`}>
              <Dial value={progress(p)} size={46} tone={done ? 'done' : p.status !== 'active' ? 'idle' : p.due < today ? 'late' : ''} />
              <span className="pcard-n">
                <b dir="auto">{p.name}</b>
                <span>
                  {p.status !== 'active' && !done && <i className="st">{projectStatusName(t, p.status)}</i>}
                  <Meta p={p} />
                </span>
              </span>
              <Due due={p.due} done={done} doneAt={p.doneAt} masc />
              {!done && <Fuse labels={false} spark={18} start={startDay(p.createdAt, p.due)} due={p.due} marks={marksOf(s.tasks, p.id, today)} />}
            </Link>
          )
        })}
      </div>
    </section>
  )
}

const ORDER: ProjectStatus[] = ['active', 'coming', 'postponed', 'on_hold', 'done']

export function ProjectsPage() {
  const s = useStore()
  const { t } = s
  const phone = useIsPhone()
  const [status, setStatus] = useState<ProjectStatus | 'all'>('all')
  const list = s.projects
    .filter((p) => status === 'all' || p.status === status)
    .sort((a, b) => ORDER.indexOf(a.status) - ORDER.indexOf(b.status) || (a.status === 'done' ? (b.doneAt ?? 0) - (a.doneAt ?? 0) : a.due.localeCompare(b.due)))
  const count = (x: ProjectStatus) => s.projects.filter((p) => p.status === x).length
  return (
    <div className="enter">
      <PageHead title={t.projects} count={s.loaded ? s.projects.length : undefined}>
        <button type="button" className="btn dark act" onClick={() => s.setNewProject(true)} aria-label={t.newProject}>
          <Plus className="icon" weight="bold" />
          <span>{t.newProject}</span>
        </button>
      </PageHead>
      {s.projects.length > 0 && (
        <div className="bar a" style={{ '--i': 1 } as CSSProperties}>
          <div className="chips noscroll" role="group" aria-label={t.status}>
            <button type="button" className="chip" aria-pressed={status === 'all'} onClick={() => setStatus('all')}>
              {t.pAll}
            </button>
            {PROJECT_STATUS.filter((x) => count(x.id) || x.id === status).map((x) => (
              <button key={x.id} type="button" className="chip" aria-pressed={status === x.id} onClick={() => setStatus(x.id)}>
                {t[x.key]}
                <span className="tnum">{count(x.id)}</span>
              </button>
            ))}
          </div>
        </div>
      )}
      {!s.loaded ? (
        <Skeleton rows={5} />
      ) : !list.length ? (
        <Empty
          action={
            <button type="button" className="btn primary sm" onClick={() => s.setNewProject(true)}>
              <Plus className="icon" weight="bold" />
              {t.newProject}
            </button>
          }
        >
          {s.projects.length ? t.noProjectsHere : t.noProjects}
        </Empty>
      ) : phone ? (
        <PhoneProjects list={list} />
      ) : (
        <Lanes list={list} />
      )}
    </div>
  )
}

export function ProjectPage() {
  const s = useStore()
  const { t, today } = s
  const { id } = useParams()
  const [full, setFull] = useState<ProjectDetail | null>(null)
  const [missing, setMissing] = useState(false)
  const [moving, setMoving] = useState(false)
  const [mode, setMode] = useMode()
  const [f, setF] = useState<Filters>(NO_FILTERS)
  const summary = s.project(id ?? null)

  useEffect(() => {
    setFull(null)
    setMissing(false)
    setMoving(false)
    setF(NO_FILTERS)
    let live = true
    api<{ project: ProjectDetail }>(`/projects/${id}?today=${today}`)
      .then((r) => live && setFull(r.project))
      .catch(() => live && setMissing(true))
    return () => {
      live = false
    }
  }, [id]) // eslint-disable-line react-hooks/exhaustive-deps

  const all = useMemo(() => s.tasks.filter((x) => x.projectId === id), [s.tasks, id])
  const tasks = useMemo(() => applyFilters(all, f, s.me.id), [all, f, s.me.id])
  const marks = useMemo(() => marksOf(s.tasks, id ?? '', today), [s.tasks, id, today])

  // The list already has the counts; the detail adds the log.
  const detail = full?.id === id ? full : null
  const p = summary ?? detail
  const moves = detail?.moves ?? []

  if (missing && !p) return <Empty>{t.errors.not_found}</Empty>
  if (!p) return <Skeleton rows={6} />

  const done = p.status === 'done'
  const apply = (next: ProjectDetail) => {
    setFull(next)
    s.putProject(next)
  }
  const patch = async (body: Record<string, unknown>) => {
    try {
      const r = await api<{ project: ProjectDetail }>(`/projects/${p.id}?today=${today}`, { method: 'PATCH', body })
      apply(r.project)
    } catch (e) {
      s.toast(t.errors[errCode(e)])
    }
  }
  const value = progress(p)
  const newDefaults = { projectId: p.id }

  return (
    <div className="enter">
      <PageHead
        className="edit"
        back={{ to: '/projects', label: t.allProjectsBack }}
        title={<EditText key={p.id} value={p.name} required oneLine aria-label={t.pName} maxLength={120} onSave={(v) => patch({ name: v })} />}
        beside={<Dropdown className="soft" value={p.status} options={PROJECT_STATUS.map((x) => ({ v: x.id, label: t[x.key] }))} onChange={(v) => patch({ status: v })} label={t.status} />}
      />
      <div className="cols top">
        <div className="stack">
          <DueBox big masc start={startDay(p.createdAt, p.due)} due={p.due} done={done} moves={moves} marks={marks} moving={moving} onMove={() => setMoving(!moving)} />
          {moving && (
            <MoveDeadlineForm<{ project: ProjectDetail }>
              url={`/projects/${p.id}/move-deadline?today=${today}`}
              due={p.due}
              onCancel={() => setMoving(false)}
              onDone={(r) => {
                apply(r.project)
                setMoving(false)
              }}
            />
          )}
        </div>
        <section className="box about a" style={{ '--i': 2 } as CSSProperties}>
          <div className="about-h">
            <Dial value={value} size={84} tone={done ? 'done' : p.due < today ? 'late' : ''}>
              {`${Math.round(value * 100)}%`}
            </Dial>
            <span>
              <b className="tnum">{t.tasksDone(p.doneCount, p.taskCount)}</b>
              {p.lateCount > 0 && !done && <em className="tnum">{t.lateTasks(p.lateCount)}</em>}
            </span>
          </div>
          <EditText key={`d${p.id}`} className="desc-in" value={p.description} placeholder={t.tDescPh} aria-label={t.tDesc} maxLength={5000} onSave={(v) => patch({ description: v })} />
          <dl className="props">
            <div>
              <dt>{t.lead}</dt>
              <dd>
                <PeoplePicker className="bare" value={p.leadIds} includeIds={p.leadIds} onChange={(ids) => patch({ leadIds: ids })} label={t.lead} />
              </dd>
            </div>
            {p.memberIds.length > 0 && (
              <div>
                <dt>{t.people}</dt>
                <dd>
                  <Avatars ids={p.memberIds} max={6} />
                </dd>
              </div>
            )}
          </dl>
        </section>
      </div>

      {moves.length > 0 && (
        <details className="box fold a" style={{ '--i': 3 } as CSSProperties}>
          <summary>
            <span>{t.pLog}</span>
            <small>{t.moved(moves.length)}</small>
            <CaretLeft className="icon" weight="bold" />
          </summary>
          <Log masc createdAt={p.createdAt} createdBy={p.leadId} moves={moves} doneAt={p.doneAt} />
        </details>
      )}

      <div className="ph part a" style={{ '--i': 4 } as CSSProperties}>
        <div className="ph-t">
          <h2>{t.pTasks}</h2>
        </div>
        <span className="grow" />
        <button type="button" className="btn soft act" onClick={() => s.openNewTask(newDefaults)} aria-label={t.newTask}>
          <Plus className="icon" weight="bold" />
          <span>{t.newTask}</span>
        </button>
        <ModeSeg mode={mode} onMode={setMode} />
      </div>
      {all.length > 0 && <Toolbar f={f} set={(x) => setF((y) => ({ ...y, ...x }))} tasks={all} showProject={false} />}
      <div className="view" key={mode}>
        {!tasks.length && mode !== 'cal' ? (
          <TaskEmpty filtered={isFiltered(f) && all.length > 0} onClear={() => setF(NO_FILTERS)} newDefaults={newDefaults} />
        ) : mode === 'board' ? (
          <Board tasks={tasks} sort={f.sort} newDefaults={newDefaults} hideProject />
        ) : mode === 'list' ? (
          <ListView tasks={tasks} sort={f.sort} hideProject empty={null} />
        ) : (
          <CalendarView tasks={tasks} projects={[p]} newDefaults={newDefaults} />
        )}
      </div>
    </div>
  )
}
