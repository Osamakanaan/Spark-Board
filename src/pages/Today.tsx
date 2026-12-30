import { CaretRight, X } from '@phosphor-icons/react'
import { useMemo, useState, type CSSProperties, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { daysBetween, dueState, fromDay, toDay } from '../../shared/dates'
import type { Task } from '../../shared/types'
import { Dial, Ticks } from '../components/Fuse'
import { Seg } from '../components/Seg'
import { PageHead } from '../components/Shell'
import { groupTasks, Rows, span } from '../components/TaskViews'
import { Avatar, CountUp, Due, everyone, Skeleton, Spark, TONE } from '../components/ui'
import { fmtFull, fmtLong, fmtWeekday } from '../lib/format'
import { useIsPhone, useSaved } from '../lib/hooks'
import { useStore } from '../store'

const TALLEST = 8

/**
 * Two weeks at a glance. One block is one task: finished ones sit on the day they were done, late ones still
 * stand on the day they were due, and the spark is on today.
 */
function Runway({ tasks, day, onDay }: { tasks: Task[]; day: string | null; onDay: (d: string | null) => void }) {
  const { t, lang, today } = useStore()
  const phone = useIsPhone()
  const days = span(today, phone ? 2 : 6, phone ? 5 : 13)
  const first = days[0]
  const stacks = days.map((d) => {
    const open = tasks.filter((x) => x.status !== 'done' && (x.due === d || (d === first && x.due < d))).length
    const done = d <= today ? tasks.filter((x) => x.status === 'done' && x.doneAt && toDay(new Date(x.doneAt)) === d).length : 0
    return [...Array<string>(done).fill('done'), ...Array<string>(open).fill(d < today ? 'late' : d === today ? 'today' : 'next')]
  })
  // Few tasks make big blocks, many make small ones, so the tallest day always fills the space.
  const most = Math.min(TALLEST, Math.max(1, ...stacks.map((x) => x.length)))
  const block = Math.min(phone ? 18 : 24, Math.floor((phone ? 80 : 108) / most) - 3)
  return (
    <div className="runway" role="group" aria-label={t.runway} style={{ '--bh': `${block}px` } as CSSProperties}>
      {days.map((d, c) => {
        const units = stacks[c]
        const over = units.length - TALLEST
        const old = d === first && tasks.some((x) => x.status !== 'done' && x.due < d)
        const wd = fromDay(d).getDay()
        return (
          <button
            key={d}
            type="button"
            className={`rw ${d === today ? 'now' : ''} ${wd === 5 || wd === 6 ? 'we' : ''}`}
            aria-pressed={day === d}
            aria-label={`${fmtLong(lang, d)}: ${units.length}`}
            style={{ '--c': c } as CSSProperties}
            onClick={() => onDay(day === d ? null : d)}
          >
            <span className="rw-s">
              {units.slice(0, over > 0 ? TALLEST - 1 : TALLEST).map((k, u) => (
                <i key={u} className={k} style={{ '--u': u } as CSSProperties} />
              ))}
              {over > 0 && <em className="tnum">+{over + 1}</em>}
              {d === today && <Spark />}
            </span>
            <b className="tnum">{fromDay(d).getDate()}</b>
            <small>{old ? t.older : fmtWeekday(lang, d)}</small>
          </button>
        )
      })}
    </div>
  )
}

/** The small square is the legend: the same colour as this number's blocks below. */
function Figure({ n, label, tone = '', big, mark }: { n: number; label: string; tone?: string; big?: boolean; mark?: 'today' | 'next' | 'done' }) {
  return (
    <div className={`fig ${big ? 'big' : ''} ${tone}`}>
      <b className="tnum">
        <CountUp to={n} />
      </b>
      <span>
        {mark && <i className={mark} />}
        {label}
      </span>
    </div>
  )
}

function Panel({ title, to, action, i, children }: { title: string; to?: string; action?: ReactNode; i: number; children: ReactNode }) {
  const { t } = useStore()
  return (
    <section className="box panel a" style={{ '--i': i } as CSSProperties}>
      <div className="panel-h">
        <h2>{title}</h2>
        {action}
        {to && (
          <Link className="ico sm" to={to} aria-label={`${t.showAll}: ${title}`} title={t.showAll}>
            <CaretRight className="icon flip" weight="bold" />
          </Link>
        )}
      </div>
      {children}
    </section>
  )
}

function Load({ open }: { open: Task[] }) {
  const s = useStore()
  const { t } = s
  const [by, setBy] = useSaved('sb-load', 'person', ['person', 'cat'] as const)
  const rows =
    by === 'person'
      ? s.people.map((p) => ({ id: p.id, to: '/team', mark: <Avatar id={p.id} />, name: p.name, tasks: open.filter((x) => everyone(x).includes(p.id)) }))
      : s.categories.map((c) => ({ id: c.id, to: `/tasks?cat=${c.id}`, mark: <i className="dot" style={{ background: TONE[c.tone][2] }} />, name: c.name, tasks: open.filter((x) => x.categoryId === c.id) }))
  const shown = rows.filter((r) => r.tasks.length).sort((a, b) => b.tasks.length - a.tasks.length)
  return (
    <Panel
      title={t.load}
      i={5}
      action={
        <Seg
          className="sm"
          label={t.load}
          value={by}
          onChange={setBy}
          options={[
            { v: 'person', label: t.byPerson },
            { v: 'cat', label: t.byCat },
          ]}
        />
      }
    >
      {shown.length ? (
        <div className="load" key={by}>
          {shown.map((r) => (
            <Link key={r.id} to={r.to} className="load-r">
              {r.mark}
              <span className="load-n">{r.name}</span>
              <Ticks tasks={r.tasks} />
              <b className="tnum">{r.tasks.length}</b>
            </Link>
          ))}
        </div>
      ) : (
        <p className="none">{t.noOpen}</p>
      )}
    </Panel>
  )
}

function Projects() {
  const s = useStore()
  const { t } = s
  const list = s.projects
    .filter((p) => p.status === 'active')
    .sort((a, b) => a.due.localeCompare(b.due))
    .slice(0, 5)
  return (
    <Panel title={t.projects} to="/projects" i={4}>
      {list.length ? (
        <div className="plist">
          {list.map((p) => (
            <Link key={p.id} to={`/projects/${p.id}`} className="plist-r">
              <Dial value={p.taskCount ? p.doneCount / p.taskCount : 0} size={38} tone={p.due < s.today ? 'late' : ''} />
              <span>
                <b dir="auto">{p.name}</b>
                <small className="tnum">{p.lateCount > 0 ? <em>{t.lateTasks(p.lateCount)}</em> : t.tasksDone(p.doneCount, p.taskCount)}</small>
              </span>
              <Due due={p.due} done={false} masc />
            </Link>
          ))}
        </div>
      ) : (
        <p className="none">{t.noProjects}</p>
      )}
    </Panel>
  )
}

export default function Today() {
  const s = useStore()
  const { t, lang, today } = s
  const [scope, setScope] = useSaved('sb-scope', s.me.role === 'admin' ? 'all' : 'mine', ['all', 'mine'] as const)
  const [day, setDay] = useState<string | null>(null)
  const tasks = useMemo(() => (scope === 'mine' ? s.tasks.filter((x) => everyone(x).includes(s.me.id)) : s.tasks), [scope, s.tasks, s.me.id])

  const open = tasks.filter((x) => x.status !== 'done')
  const kind = (x: Task) => dueState(x.due, false, today).kind
  const late = open.filter((x) => kind(x) === 'late').length
  const now = open.filter((x) => kind(x) === 'today').length
  const week = open.filter((x) => kind(x) === 'soon').length
  const doneWeek = tasks.filter((x) => x.doneAt && daysBetween(toDay(new Date(x.doneAt)), today) < 7).length
  const next = open.map((x) => x.due).sort()[0]
  const groups = groupTasks(open, today, t).filter((g) => g.key !== 'later')

  const dayTasks = day ? open.filter((x) => x.due === day) : []
  const dayDone = day ? tasks.filter((x) => x.status === 'done' && x.doneAt && toDay(new Date(x.doneAt)) === day) : []

  return (
    <div className="enter">
      <PageHead title={t.hello(new Date().getHours(), s.me.name.split(' ')[0])} sub={<span className="tnum">{fmtFull(lang, today)}</span>} className="hello">
        <Seg
          className="scope"
          label={t.assignee}
          value={scope}
          onChange={(v) => {
            setScope(v)
            setDay(null)
          }}
          options={[
            { v: 'all', label: t.scopeAll },
            { v: 'mine', label: t.scopeMine },
          ]}
        />
      </PageHead>

      <section className="hero a" style={{ '--i': 1 } as CSSProperties}>
        <div className="hero-h">
          {/* One main number: what is late, else what is due today, else how long until something is. */}
          {late > 0 ? (
            <Figure big tone="late" n={late} label={t.hLate(late)} />
          ) : now > 0 ? (
            <Figure big tone="now" n={now} label={t.hToday} />
          ) : next ? (
            <Figure big n={daysBetween(today, next)} label={t.hNext(daysBetween(today, next))} />
          ) : (
            <Figure big n={0} label={t.hClear} />
          )}
          <span className="grow" />
          {late > 0 && <Figure n={now} label={t.hToday} mark="today" />}
          <Figure n={week} label={t.hWeek} mark="next" />
          <Figure n={doneWeek} label={t.hDoneWeek} mark="done" />
        </div>
        <Runway key={scope} tasks={tasks} day={day} onDay={setDay} />
      </section>

      <div className="cols">
        <section className="box a" style={{ '--i': 3 } as CSSProperties}>
          {!s.loaded ? (
            <Skeleton rows={6} className="flat" />
          ) : day ? (
            <div className="swap" key={day}>
              <h2 className="gh">
                {fmtLong(lang, day)}
                <button type="button" className="ico sm end" onClick={() => setDay(null)} aria-label={t.close}>
                  <X className="icon" weight="bold" />
                </button>
              </h2>
              {dayTasks.length > 0 && <Rows tasks={dayTasks} />}
              {dayDone.length > 0 && (
                <>
                  <h3 className="gh sub">{t.dayDone(dayDone.length)}</h3>
                  <Rows tasks={dayDone} />
                </>
              )}
              {!dayTasks.length && !dayDone.length && <p className="none">{t.nothingDay}</p>}
            </div>
          ) : groups.length ? (
            groups.map((g) => (
              <div key={g.key} className={`g-${g.key}`}>
                <h2 className="gh">
                  {g.label} <span className="tnum">{g.tasks.length}</span>
                </h2>
                <Rows tasks={g.tasks} limit={g.key === 'late' ? 6 : 5} />
              </div>
            ))
          ) : (
            <div className="clear">
              <Spark />
              <p>{open.length ? t.allClear : t.noOpen}</p>
            </div>
          )}
        </section>
        <div className="cols-side">
          <Projects />
          {scope === 'all' && <Load open={open} />}
        </div>
      </div>
    </div>
  )
}
