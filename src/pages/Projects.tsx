import { ArrowLeft, Plus, WarningCircle } from '@phosphor-icons/react'
import { useEffect, useMemo, useState, type CSSProperties } from 'react'
import { Link, useParams } from 'react-router-dom'
import type { Project, ProjectDetail, ProjectStatus } from '../../shared/types'
import { EditText } from '../components/Grow'
import { DueBlock, Log, MoveDeadlineForm } from '../components/MoveDeadline'
import { Dropdown, PeoplePicker } from '../components/Pickers'
import { Seg } from '../components/Seg'
import { HeadTools, PageHead } from '../components/Shell'
import { applyFilters, isFiltered, ModeSeg, NO_FILTERS, Toolbar, useMode, type Filters, type Mode } from '../components/TaskHead'
import { Board, CalendarView, ListView, TaskEmpty } from '../components/TaskViews'
import { Avatars, DateChip, Empty, Moved, PROJECT_STATUS, Segs, Skeleton, StatusChip, Tag } from '../components/ui'
import { api, errCode } from '../lib/api'
import { useIsPhone } from '../lib/hooks'
import { useStore } from '../store'

const at = (i: number) => ({ '--i': i }) as CSSProperties

function Progress({ p }: { p: Project }) {
  const { t } = useStore()
  return (
    <div className="prog">
      <div className="pl">
        <span className="tnum">{t.tasksDone(p.doneCount, p.taskCount)}</span>
        <b className="tnum">{p.taskCount ? Math.round((p.doneCount / p.taskCount) * 100) : 0}%</b>
      </div>
      <Segs done={p.doneCount} late={p.status === 'done' ? 0 : p.lateCount} total={p.taskCount} />
    </div>
  )
}

function LateChip({ n }: { n: number }) {
  const { t } = useStore()
  if (!n) return null
  return (
    <span className="lchip tnum">
      <WarningCircle className="icon" weight="fill" />
      {t.lateTasks(n)}
    </span>
  )
}

/** The categories of the project's tasks. */
function ProjectTags({ project }: { project: Project }) {
  const s = useStore()
  const used = new Set(s.tasks.filter((x) => x.projectId === project.id).map((x) => x.categoryId))
  const ids = s.categories.filter((c) => (used.size ? used.has(c.id) : project.categoryIds.includes(c.id))).map((c) => c.id)
  return (
    <>
      {ids.map((id) => (
        <Tag key={id} categoryId={id} />
      ))}
    </>
  )
}

function ProjectCard({ p, i }: { p: Project; i: number }) {
  const s = useStore()
  const done = p.status === 'done'
  const leads = p.leadIds.map((id) => s.person(id)?.name).filter(Boolean)
  return (
    <Link to={`/projects/${p.id}`} className={`pcard a ${done ? 'is-done' : ''}`} style={at(i)}>
      <span className="prow">
        <StatusChip status={p.status} />
        <span className="grow" />
        <Moved n={p.moveCount} />
        <DateChip due={p.due} done={done} doneAt={p.doneAt} masc />
      </span>
      <span className="pn">
        <b className="pt" dir="auto">
          {p.name}
        </b>
        {p.description && (
          <span className="pd" dir="auto">
            {p.description}
          </span>
        )}
      </span>
      <Progress p={p} />
      <span className="pf">
        <Avatars ids={[...p.leadIds, ...p.memberIds]} max={4} />
        <span className="pl-n" dir="auto">
          {leads.join(s.lang === 'ar' ? '، ' : ', ')}
        </span>
        {!done && <LateChip n={p.lateCount} />}
      </span>
    </Link>
  )
}

const ORDER: ProjectStatus[] = ['active', 'coming', 'postponed', 'on_hold', 'done']

export function ProjectsPage() {
  const s = useStore()
  const { t } = s
  const [status, setStatus] = useState<ProjectStatus | 'all'>('all')
  const list = s.projects
    .filter((p) => status === 'all' || p.status === status)
    .sort((a, b) => ORDER.indexOf(a.status) - ORDER.indexOf(b.status) || (a.status === 'done' ? (b.doneAt ?? 0) - (a.doneAt ?? 0) : a.due.localeCompare(b.due)))
  const count = (x: ProjectStatus) => s.projects.filter((p) => p.status === x).length
  const tabs = [
    { v: 'all' as ProjectStatus | 'all', label: t.all, icon: <small className="tnum">{s.projects.length}</small> },
    ...PROJECT_STATUS.filter((x) => count(x.id) || x.id === status).map((x) => ({ v: x.id as ProjectStatus | 'all', label: t[x.key], icon: <small className="tnum">{count(x.id)}</small> })),
  ]
  return (
    <div className="enter">
      <PageHead title={t.projects} action={{ label: t.newProject, run: () => s.setNewProject(true) }} />
      {s.projects.length > 0 && (
        <div className="tabrow noscroll a" style={at(1)}>
          <Seg className="count" label={t.status} value={status} onChange={setStatus} options={tabs} />
        </div>
      )}
      {!s.loaded ? (
        <Skeleton rows={6} className="cards" />
      ) : list.length ? (
        <div className="pgrid" key={status}>
          {list.map((p, k) => (
            <ProjectCard key={p.id} p={p} i={k + 2} />
          ))}
        </div>
      ) : (
        <Empty
          action={
            <button type="button" className="pillbtn accent sm" onClick={() => s.setNewProject(true)}>
              <Plus className="icon" weight="bold" />
              {t.newProject}
            </button>
          }
        >
          {s.projects.length ? t.noProjectsHere : t.noProjects}
        </Empty>
      )}
    </div>
  )
}

export function ProjectPage() {
  const s = useStore()
  const { t, today } = s
  const { id } = useParams()
  const phone = useIsPhone()
  const [full, setFull] = useState<ProjectDetail | null>(null)
  const [missing, setMissing] = useState(false)
  const [moving, setMoving] = useState(false)
  const [saved, setSaved] = useMode()
  const [cal, setCal] = useState(false)
  const [f, setF] = useState<Filters>(NO_FILTERS)
  const mode: Mode = cal ? 'cal' : saved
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
  const tasks = useMemo(() => applyFilters(all, f), [all, f])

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
  const newDefaults = { projectId: p.id }
  const toolbar = all.length > 5 && <Toolbar f={f} set={(x) => setF((y) => ({ ...y, ...x }))} showProject={false} sortable={mode !== 'cal'} />

  return (
    <div className="enter">
      <div className="head slim a" style={at(0)}>
        <Link className="backlink" to="/projects">
          <ArrowLeft className="icon flip" />
          {t.projects}
        </Link>
        <span className="grow" />
        {phone && <HeadTools />}
      </div>
      <div className="phero">
        <section className="panel a" style={at(1)}>
          <div className="tags">
            <StatusChip status={p.status} />
            <ProjectTags project={p} />
            <Moved n={p.moveCount} />
          </div>
          <div className="d-text big">
            <EditText key={p.id} className="title-in" value={p.name} required oneLine aria-label={t.pName} maxLength={120} onSave={(v) => patch({ name: v })} />
            <EditText key={`d${p.id}`} className="desc-in" value={p.description} placeholder={t.tDescPh} aria-label={t.tDesc} maxLength={5000} onSave={(v) => patch({ description: v })} />
          </div>
          <Progress p={p} />
          <div className="pmeta">
            <div>
              {t.lead}
              <PeoplePicker className="full" value={p.leadIds} includeIds={p.leadIds} onChange={(ids) => patch({ leadIds: ids })} label={t.lead} />
            </div>
            <div>
              {t.status}
              <Dropdown className="full" value={p.status} options={PROJECT_STATUS.map((x) => ({ v: x.id, label: t[x.key], sw: x.color }))} onChange={(v) => patch({ status: v })} label={t.status} />
            </div>
            {p.memberIds.length > 0 && (
              <div className="pmem">
                {t.people}
                <Avatars ids={p.memberIds} max={5} size={36} />
              </div>
            )}
          </div>
        </section>
        <section className="panel a" style={at(2)}>
          <DueBlock masc due={p.due} done={done} moving={moving} onMove={() => setMoving(!moving)}>
            {!done && p.lateCount > 0 && (
              <p className="tnum">
                <WarningCircle className="icon" weight="fill" />
                {t.lateTasks(p.lateCount)}
              </p>
            )}
          </DueBlock>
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
          <div className="sec">
            <h3 className="sh">{t.pLog}</h3>
            <Log masc createdAt={p.createdAt} createdBy={p.leadId} moves={moves} doneAt={p.doneAt} />
          </div>
        </section>
      </div>

      <div className="head part a" style={at(3)}>
        <h2>{t.pTasks}</h2>
        <ModeSeg
          mode={mode}
          onMode={(m) => {
            setCal(m === 'cal')
            if (m !== 'cal') setSaved(m)
          }}
        />
        {phone && toolbar}
        <span className="grow" />
        <button type="button" className={phone ? 'sqbtn accent' : 'pillbtn accent'} onClick={() => s.openNewTask(newDefaults)} aria-label={t.newTask}>
          <Plus className="icon" weight="bold" />
          {!phone && t.newTask}
        </button>
      </div>
      {!phone && toolbar}
      <div className="view" key={mode}>
        {mode === 'cal' ? (
          <CalendarView tasks={tasks} projects={[p]} newDefaults={newDefaults} hideProject />
        ) : !tasks.length ? (
          <TaskEmpty filtered={isFiltered(f) && all.length > 0} onClear={() => setF(NO_FILTERS)} newDefaults={newDefaults} />
        ) : mode === 'board' ? (
          <Board tasks={tasks} sort={f.sort} newDefaults={newDefaults} hideProject />
        ) : (
          <ListView tasks={tasks} sort={f.sort} hideProject />
        )}
      </div>
    </div>
  )
}
