import { ArrowUpRight, CalendarBlank, CalendarCheck, Clock, Lightning, Plus, SealCheck, type Icon } from '@phosphor-icons/react'
import { useState, type CSSProperties } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { addDays, daysBetween, dueState, fromDay, toDay } from '../../shared/dates'
import type { Project } from '../../shared/types'
import { HeadTools } from '../components/Shell'
import { Rows, sorter } from '../components/TaskViews'
import { Avatars, CountUp, Segs, Skeleton, TONE } from '../components/ui'
import { fmtFull, fmtLong, fmtMid, fmtShort, fmtWeekday } from '../lib/format'
import { useIsPhone } from '../lib/hooks'
import { useStore } from '../store'
import { SHOW } from './Tasks'

const at = (i: number) => ({ '--i': i }) as CSSProperties

/** The dark card: the project whose deadline is closest, and what is next in it. */
function Focus({ p, i }: { p: Project; i: number }) {
  const s = useStore()
  const { t, lang, today } = s
  const left = daysBetween(today, p.due)
  const next = s.tasks
    .filter((x) => x.projectId === p.id && x.status !== 'done')
    .sort(sorter('due'))
    .slice(0, 2)
  return (
    <section className="focus a" style={at(i)}>
      <div className="top">
        <div>
          <span className="eyebrow">{t.focus}</span>
          <h2>
            <Link to={`/projects/${p.id}`} className="cover" dir="auto">
              {p.name}
            </Link>
          </h2>
        </div>
        <span className="cd">
          <b className="tnum">
            <CountUp to={left} />
          </b>
          <small>{t.leftWord(left)}</small>
        </span>
      </div>
      <div className="fnext">
        {next.map((x) => {
          const k = dueState(x.due, false, today)
          return (
            <button key={x.id} type="button" onClick={() => s.openTask(x.id)}>
              <i style={{ background: TONE[s.category(x.categoryId)?.tone ?? 'grey'][2] }} />
              <span dir="auto">{x.title}</span>
              <small className={`tnum ${k.kind}`}>{k.kind === 'late' ? t.dLate(k.days) : k.kind === 'today' ? t.dToday : k.days === 1 ? t.dTom : fmtShort(lang, x.due)}</small>
            </button>
          )
        })}
        {!next.length && <p>{p.taskCount ? t.focusDone : t.focusNone}</p>}
      </div>
      <Segs done={p.doneCount} late={p.lateCount} total={p.taskCount} />
      <div className="fl">
        <span className="tnum">{t.tasksDone(p.doneCount, p.taskCount)}</span>
        <b className="tnum">{p.taskCount ? Math.round((p.doneCount / p.taskCount) * 100) : 0}%</b>
      </div>
      <div className="ff">
        <Avatars ids={[...p.leadIds, ...p.memberIds]} max={4} />
        <span className="date tnum">
          <CalendarBlank className="icon" />
          {fmtMid(lang, p.due)}
        </span>
      </div>
    </section>
  )
}

export default function Overview() {
  const s = useStore()
  const { t, lang, today, tasks } = s
  const nav = useNavigate()
  const phone = useIsPhone()
  const [picked, setPicked] = useState<string | null>(null)

  const open = tasks.filter((x) => x.status !== 'done')
  const late = open.filter((x) => SHOW.late(x, today)).sort(sorter('due'))
  const days = Array.from({ length: 7 }, (_, k) => addDays(today, k))
  const week = open.filter((x) => x.due >= today && x.due <= days[6])
  const next = open.filter((x) => x.due >= today).sort(sorter('due')).slice(0, 5)
  const count = (k: keyof typeof SHOW) => tasks.filter((x) => SHOW[k](x, today)).length

  const focus = s.projects.filter((p) => p.status === 'active' && p.due >= today).sort((a, b) => a.due.localeCompare(b.due))[0]

  // Opens on the first day that has something in it.
  const day = picked && picked >= today && picked <= days[6] ? picked : (days.find((d) => week.some((x) => x.due === d)) ?? today)
  const dayTasks = week.filter((x) => x.due === day).sort(sorter('due'))

  const series = days.map((_, k) => {
    const d = addDays(today, k - 6)
    return { d, n: tasks.filter((x) => x.doneAt && toDay(new Date(x.doneAt)) === d).length }
  })
  // One task a day should not look like a record day.
  const most = Math.max(3, ...series.map((x) => x.n))
  const sum = series.reduce((n, x) => n + x.n, 0)

  const split = s.categories
    .map((c) => ({ c, n: open.filter((x) => x.categoryId === c.id).length, late: late.filter((x) => x.categoryId === c.id).length }))
    .filter((x) => x.n)
    .sort((a, b) => b.n - a.n)

  const tile = (i: number, k: keyof typeof SHOW, Ico: Icon, bg: string, fg: string, label: string, loud = false) => {
    const n = count(k)
    return (
      <Link className={`tile a ${loud && n ? 'late' : ''}`} style={at(i)} to={`/tasks?show=${k}`}>
        <span className="th">
          <span className="ic" style={{ background: bg, color: fg }}>
            <Ico className="icon" weight="fill" />
          </span>
          {label}
        </span>
        <span className="tv">
          <b className="tnum">
            <CountUp to={n} />
          </b>
          <span>{t.taskWord(n)}</span>
        </span>
      </Link>
    )
  }

  const welcome = (
    <header className="welcome a" style={at(0)}>
      <div>
        <h1>{t.welcome(s.me.name.split(' ')[0])}</h1>
        <p className="sub tnum">
          <span>{phone ? fmtLong(lang, today) : fmtFull(lang, today)}</span>
          {s.loaded && <span>{late.length ? t.subLate(late.length) : t.subWeek(week.length)}</span>}
        </p>
      </div>
      <span className="grow" />
      {phone ? (
        <HeadTools />
      ) : (
        <button type="button" className="pillbtn accent" onClick={() => s.openNewTask()}>
          <Plus className="icon" weight="bold" />
          {t.newTask}
        </button>
      )}
    </header>
  )
  if (!s.loaded)
    return (
      <div className="enter">
        {welcome}
        <Skeleton rows={6} className="cards" />
      </div>
    )

  return (
    <div className="enter">
      {welcome}
      <div className="ov">
        {focus && <Focus p={focus} i={1} />}
        <div className={`tiles ${focus ? '' : 'wide'}`}>
          {tile(2, 'today', CalendarCheck, 'var(--t-blue)', 'var(--t-blue-i)', t.kToday)}
          {tile(3, 'doing', Lightning, 'var(--t-violet)', 'var(--t-violet-i)', t.kDoing)}
          {tile(4, 'late', Clock, 'var(--t-orange)', 'var(--t-orange-i)', t.kLate, true)}
          {tile(5, 'done', SealCheck, 'var(--t-green)', 'var(--t-green-i)', t.kDone)}
        </div>

        <section className="panel c-week a" style={at(6)}>
          <div className="panel-h">
            <h2>{t.week}</h2>
            <span className="grow" />
            <Link className="sqbtn" to="/tasks?view=cal" aria-label={t.calendar} title={t.calendar}>
              <ArrowUpRight className="icon flip" />
            </Link>
          </div>
          <div className="days">
            {days.map((d) => {
              const on = week.filter((x) => x.due === d)
              return (
                <button key={d} type="button" className="dpill" aria-pressed={d === day} aria-label={`${fmtLong(lang, d)}: ${on.length}`} onClick={() => setPicked(d)}>
                  <b className="tnum">{fromDay(d).getDate()}</b>
                  <small>{phone ? t.wdS[fromDay(d).getDay()] : fmtWeekday(lang, d)}</small>
                  <span>
                    {on.slice(0, 3).map((x) => (
                      <i key={x.id} style={{ background: TONE[s.category(x.categoryId)?.tone ?? 'grey'][2] }} />
                    ))}
                  </span>
                </button>
              )
            })}
          </div>
          {dayTasks.length ? (
            <Rows key={day} tasks={dayTasks} limit={4} swap={!!picked} />
          ) : (
            <div className="nothing">
              <p>{t.nothingDay}</p>
              <button type="button" className="pillbtn soft sm" onClick={() => s.openNewTask({ due: day })}>
                <Plus className="icon" weight="bold" />
                {t.addHere}
              </button>
            </div>
          )}
        </section>

        <section className="panel c-chart a" style={at(7)}>
          <div className="panel-h">
            <h2>{t.completion}</h2>
            <span className="grow" />
            <span className="panel-n">
              <b className="tnum">{sum}</b> {t.in7}
            </span>
          </div>
          <div className="bars">
            {series.map((x, k) => (
              <div className={`barc ${k === 6 ? 'today' : ''}`} key={x.d} title={fmtLong(lang, x.d)}>
                <b className="tnum">{x.n}</b>
                <span className="bar">{x.n > 0 && <i style={{ height: `${(x.n / most) * 100}%`, '--i': k } as CSSProperties} />}</span>
                <small>{t.wdS[fromDay(x.d).getDay()]}</small>
              </div>
            ))}
          </div>
        </section>

        <section className="panel c-late a" style={at(8)}>
          <div className="panel-h">
            <h2>{late.length ? t.lateList : t.nextList}</h2>
            {late.length > 0 && <span className="late-n tnum">({late.length})</span>}
            {!late.length && (
              <span className="okchip">
                <SealCheck className="icon" weight="fill" />
                {t.noLate}
              </span>
            )}
            <span className="grow" />
            <Link className="sqbtn" to={late.length ? '/tasks?show=late' : '/tasks'} aria-label={t.showAll} title={t.showAll}>
              <ArrowUpRight className="icon flip" />
            </Link>
          </div>
          {late.length || next.length ? <Rows tasks={late.length ? late : next} limit={5} /> : <p className="nothing">{t.noOpen}</p>}
        </section>

        <section className="panel c-cats a" style={at(9)}>
          <div className="panel-h">
            <h2>{t.split}</h2>
          </div>
          {split.length ? (
            <>
              <div className="split" aria-hidden="true">
                {split.map((x, k) => (
                  <span key={x.c.id} style={{ flexGrow: x.n, background: TONE[x.c.tone][2], '--i': k } as CSSProperties} />
                ))}
              </div>
              <div className="legend">
                {split.map((x) => (
                  <button key={x.c.id} type="button" onClick={() => nav(`/tasks?cat=${x.c.id}`)}>
                    <i style={{ background: TONE[x.c.tone][2] }} />
                    <span dir="auto">{x.c.name}</span>
                    {x.late > 0 && <em className="tnum">{t.nLate(x.late)}</em>}
                    <b className="tnum">{x.n}</b>
                    <small className="tnum">{Math.round((x.n / open.length) * 100)}%</small>
                  </button>
                ))}
              </div>
            </>
          ) : (
            <p className="nothing">{t.noOpen}</p>
          )}
        </section>
      </div>
    </div>
  )
}
