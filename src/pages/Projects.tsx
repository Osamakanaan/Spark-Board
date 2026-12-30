import { ArrowLeft, ArrowClockwise, Plus, WarningCircle } from '@phosphor-icons/react'
import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import type { Project, ProjectDetail, ProjectStatus } from '../../shared/types'
import { History, MoveDeadlineForm } from '../components/MoveDeadline'
import { Dropdown, PeoplePicker } from '../components/Pickers'
import { MenuButton } from '../components/Shell'
import { applyFilters, Seg, Toolbar, useIsPhone, type Filters, type Mode } from '../components/TaskHead'
import { Board, CalendarView, ListView, PhoneList } from '../components/TaskViews'
import { Avatars, bigDue, DateChip, Moved, PROJECT_STATUS, StatusChip, Tag } from '../components/ui'
import { api, errCode } from '../lib/api'
import { fmtFull } from '../lib/format'
import { useStore } from '../store'

function Progress({ p, i = 0 }: { p: Project; i?: number }) {
  const { t } = useStore()
  const pct = p.taskCount ? Math.round((p.doneCount / p.taskCount) * 100) : 0
  return (
    <div className="prog">
      <div className="pl">
        <span className="tnum">{t.tasksDone(p.doneCount, p.taskCount)}</span>
        <b className="tnum">{pct}%</b>
      </div>
      <div className="ptrack">
        <span style={{ width: `${pct}%`, '--i': i } as React.CSSProperties} />
      </div>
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

function ProjectTags({ project, max }: { project: Project; max?: number }) {
  const s = useStore()
  const taskCats = [...new Set(s.tasks.filter((x) => x.projectId === project.id).map((x) => x.categoryId))]
  const raw = taskCats.length ? taskCats : project.categoryIds
  const order = new Map(s.categories.map((c, idx) => [c.id, idx]))
  const sorted = [...new Set(raw)]
    .filter((cid) => s.category(cid))
    .sort((a, b) => (order.get(a) ?? 999) - (order.get(b) ?? 999))
  const shown = max && sorted.length > max ? sorted.slice(0, max) : sorted
  const rest = sorted.length - shown.length
  return (
    <>
      {shown.map((cid) => (
        <Tag key={cid} categoryId={cid} />
      ))}
      {rest > 0 && <span className="tag tag-more tnum">+{rest}</span>}
    </>
  )
}

export function ProjectsPage() {
  const s = useStore()
  const { t, lang, today } = s
  const nav = useNavigate()
  const [status, setStatus] = useState<ProjectStatus | 'all'>('all')
  const list = s.projects.filter((p) => status === 'all' || p.status === status).sort((a, b) => a.due.localeCompare(b.due))
  const sep = lang === 'ar' ? '، ' : ', '
  return (
    <div className="enter" style={{ display: 'contents' }}>
      <div className="head a" style={{ '--i': 0 } as React.CSSProperties}>
        <MenuButton />
        <h1>{t.projects}</h1>
        <Dropdown
          value={status}
          options={[{ v: 'all' as ProjectStatus | 'all', label: t.allProjects }, ...PROJECT_STATUS.map((x) => ({ v: x.id as ProjectStatus | 'all', label: t[x.key], sw: x.color }))]}
          onChange={setStatus}
          label={t.status}
        />
        <div className="grow" />
        <button className="pillbtn accent" onClick={() => s.setNewProject(true)}>
          <Plus className="icon" weight="bold" />
          {t.newProject}
        </button>
      </div>
      {s.loaded && !list.length && <div className="empty a">{t.noProjects}</div>}
      <div className="pgrid">
        {list.map((p, k) => {
          const late = p.status === 'active' && p.due < today
          return (
            <button key={p.id} className={`pcard a ${late ? 'late' : ''}`} style={{ '--i': k + 1 } as React.CSSProperties} onClick={() => nav(`/projects/${p.id}`)}>
              <span className="prow">
                <StatusChip status={p.status} />
              </span>
              <span>
                <span className="pt">{p.name}</span>
                {p.description && <span className="pd">{p.description}</span>}
              </span>
              <Progress p={p} i={k} />
              <span className="prow">
                <DateChip due={p.due} done={p.status === 'done'} />
                <LateChip n={p.lateCount} />
                <Moved n={p.moveCount} />
              </span>
              <span className="pf">
                <Avatars ids={[...p.leadIds, ...p.memberIds]} />
                <span style={{ color: 'var(--muted)', fontSize: 13.5, marginInlineStart: 'auto', minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {t.lead}:{' '}
                  <span style={{ color: 'var(--fg)' }}>
                    {p.leadIds
                      .map((id) => s.person(id)?.name)
                      .filter(Boolean)
                      .join(sep)}
                  </span>
                </span>
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}

export function ProjectPage() {
  const s = useStore()
  const { t, lang, today } = s
  const { id } = useParams()
  const phone = useIsPhone()
  const [p, setP] = useState<ProjectDetail | null>(null)
  const [missing, setMissing] = useState(false)
  const [pp, setPp] = useState(false)
  const [mode, setMode] = useState<Mode>('board')
  const [f, setF] = useState<Filters>({ q: '', sort: 'due', cat: 'all', project: 'all', mine: false })
  const summary = s.project(id ?? null)

  useEffect(() => {
    setP(null)
    setPp(false)
    api<{ project: ProjectDetail }>(`/projects/${id}?today=${today}`)
      .then((r) => setP(r.project))
      .catch(() => setMissing(true))
  }, [id]) // eslint-disable-line react-hooks/exhaustive-deps

  // Keep counts in step when tasks change elsewhere.
  useEffect(() => {
    if (summary && p) setP((x) => (x ? { ...x, ...summary, moves: x.moves } : x))
  }, [summary]) // eslint-disable-line react-hooks/exhaustive-deps

  const tasks = useMemo(() => applyFilters(s.tasks.filter((x) => x.projectId === id), f, s.me.id), [s.tasks, f, id, s.me.id])

  if (missing) return <div className="empty">{t.errors.not_found}</div>
  if (!p) return null

  const done = p.status === 'done'
  const big = bigDue(t, p.due, done, today)
  const apply = (next: ProjectDetail) => {
    setP(next)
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

  return (
    <div className="enter" style={{ display: 'contents' }}>
      <div className="head a" style={{ '--i': 0 } as React.CSSProperties}>
        <MenuButton />
        <Link className="backlink" to="/projects">
          <ArrowLeft className="icon flip" />
          {t.back}
        </Link>
      </div>
      <div className="phero">
        <section className="panel a" style={{ '--i': 1 } as React.CSSProperties}>
          <div className="tags">
            <ProjectTags project={p} />
            <StatusChip status={p.status} />
            <Moved n={p.moves.length} />
          </div>
          <div>
            <input
              className="title-in"
              style={{ fontSize: 34 }}
              key={`n${p.name}`}
              defaultValue={p.name}
              aria-label={t.pName}
              maxLength={120}
              onBlur={(e) => {
                const v = e.target.value.trim()
                if (v && v !== p.name) patch({ name: v })
                else e.target.value = p.name
              }}
              onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
            />
            <textarea
              className="desc-in"
              key={`d${p.description}`}
              defaultValue={p.description}
              placeholder={t.tDesc}
              aria-label={t.tDesc}
              rows={Math.min(6, Math.max(1, p.description.split('\n').length))}
              onBlur={(e) => e.target.value.trim() !== p.description && patch({ description: e.target.value.trim() })}
            />
          </div>
          <Progress p={p} />
          <div className="pmeta">
            <div>
              {t.lead}
              <PeoplePicker value={p.leadIds} includeIds={p.leadIds} onChange={(ids) => patch({ leadIds: ids })} label={t.lead} />
            </div>
            <div>
              {t.status}
              <Dropdown value={p.status} options={PROJECT_STATUS.map((x) => ({ v: x.id, label: t[x.key], sw: x.color }))} onChange={(v) => patch({ status: v })} label={t.status} />
            </div>
            {p.memberIds.length > 0 && (
              <div>
                {t.members}
                <span style={{ height: 44 }}>
                  <Avatars ids={p.memberIds} />
                </span>
              </div>
            )}
          </div>
        </section>
        <section className="panel a" style={{ '--i': 2 } as React.CSSProperties}>
          <div className={`dl ${big.kind}`}>
            <span className="l">{t.deadline}</span>
            <span className="b tnum">{big.text}</span>
            <span className="d tnum">{fmtFull(lang, p.due)}</span>
            {!done && (
              <button className="pillbtn" onClick={() => setPp(!pp)} aria-expanded={pp}>
                <ArrowClockwise className="icon" weight="bold" />
                {t.move}
              </button>
            )}
          </div>
          {pp && (
            <MoveDeadlineForm<{ project: ProjectDetail }>
              url={`/projects/${p.id}/move-deadline?today=${today}`}
              due={p.due}
              onCancel={() => setPp(false)}
              onDone={(r) => {
                apply(r.project)
                setPp(false)
              }}
            />
          )}
          <LateChip n={p.lateCount} />
          <div>
            <div className="sh">{t.history}</div>
            <History createdAt={p.createdAt} createdBy={p.leadId} moves={p.moves} doneAt={p.doneAt} doneBy={p.leadId} />
          </div>
        </section>
      </div>

      <div className="head a" style={{ '--i': 3, marginTop: 8 } as React.CSSProperties}>
        <h1 style={{ fontSize: 26 }}>{t.pTasks}</h1>
        <Seg mode={mode} onMode={setMode} />
        <div className="grow" />
        <button className="pillbtn accent" onClick={() => s.openNewTask({ projectId: p.id })}>
          <Plus className="icon" weight="bold" />
          {t.newTask}
        </button>
      </div>
      <Toolbar f={f} set={(x) => setF((y) => ({ ...y, ...x }))} showProject={false} />
      {mode === 'board' ? (
        <Board tasks={tasks} sort={f.sort} newDefaults={{ projectId: p.id }} hideProject />
      ) : mode === 'list' ? (
        phone ? (
          <PhoneList tasks={tasks} sort={f.sort} />
        ) : (
          <ListView tasks={tasks} sort={f.sort} />
        )
      ) : (
        <CalendarView tasks={tasks} />
      )}
    </div>
  )
}
