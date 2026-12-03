import { ArrowUpRight, CalendarBlank, CalendarCheck, Clock, Lightning, Plus, SealCheck } from '@phosphor-icons/react'
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { addDays, daysBetween, dueState, fromDay, toDay } from '../../shared/dates'
import { MenuButton } from '../components/Shell'
import { TaskRow } from '../components/TaskViews'
import { Avatars, TONE } from '../components/ui'
import { fmtFull, fmtMid, fmtWeekday } from '../lib/format'
import { useStore } from '../store'

/** Numbers count up once when the view opens. */
function CountUp({ to }: { to: number }) {
  const [n, setN] = useState(to)
  const done = useRef(false)
  useEffect(() => {
    if (done.current || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    done.current = true
    const t0 = performance.now()
    let raf = 0
    const f = (now: number) => {
      const p = Math.min(1, (now - t0) / 900)
      setN(Math.round(to * (1 - Math.pow(1 - p, 3))))
      if (p < 1) raf = requestAnimationFrame(f)
    }
    raf = requestAnimationFrame(f)
    return () => cancelAnimationFrame(raf)
  }, [to])
  useEffect(() => {
    if (done.current) setN(to)
  }, [to])
  return <>{n}</>
}

export default function Overview() {
  const s = useStore()
  const { t, lang, today, tasks } = s
  const nav = useNavigate()
  const [day, setDay] = useState(0)
  const [swap, setSwap] = useState(0)
  let i = 0
  const A = () => ({ className: 'a', style: { '--i': i++ } as React.CSSProperties })

  const open = tasks.filter((x) => x.status !== 'done')
  const kind = (x: (typeof tasks)[number]) => dueState(x.due, false, today).kind
  const late = open.filter((x) => kind(x) === 'late').sort((a, b) => a.due.localeCompare(b.due))
  const week = open.filter((x) => kind(x) === 'today' || kind(x) === 'soon')
  const todayN = open.filter((x) => kind(x) === 'today').length
  const doingN = open.filter((x) => x.status === 'doing' || x.status === 'review').length
  const monthStart = fromDay(addDays(today, -30)).getTime()
  const doneM = tasks.filter((x) => x.status === 'done' && (x.doneAt ?? 0) >= monthStart).length

  const focus = s.projects
    .filter((p) => p.status === 'active' && daysBetween(today, p.due) >= 0)
    .sort((a, b) => a.due.localeCompare(b.due))[0]

  const pickDay = addDays(today, day)
  const dayTasks = open.filter((x) => x.due === pickDay)

  const series = Array.from({ length: 7 }, (_, k) => {
    const d = addDays(today, k - 6)
    return { d, n: tasks.filter((x) => x.doneAt && toDay(new Date(x.doneAt)) === d).length }
  })
  const mx = Math.max(4, ...series.map((x) => x.n))

  const tot = open.length || 1
  const split = s.categories
    .map((c) => ({ c, n: open.filter((x) => x.categoryId === c.id).length, lt: late.filter((x) => x.categoryId === c.id).length }))
    .filter((x) => x.n)

  const tile = (cls: string, Icon: typeof Clock, bg: string, fg: string, label: string, n: number, go: () => void) => (
    <button className={`tile ${cls} a`} style={{ '--i': i++ } as React.CSSProperties} onClick={go}>
      <span className="th">
        <span className="ic" style={{ background: bg, color: fg }}>
          <Icon className="icon" weight="fill" />
        </span>
        {label}
      </span>
      <span className="tv">
        <b className="tnum">
          <CountUp to={n} />
        </b>
        <span>{t.task}</span>
      </span>
    </button>
  )

  let focusEl = null
  if (focus) {
    const left = daysBetween(today, focus.due)
    const segN = Math.min(12, Math.max(1, focus.taskCount))
    const on = focus.taskCount ? Math.round((focus.doneCount / focus.taskCount) * segN) : 0
    focusEl = (
      <button className="focus a" style={{ '--i': i++ } as React.CSSProperties} onClick={() => nav(`/projects/${focus.id}`)}>
        <span className="top">
          <span>
            <span className="eyebrow">{t.focus}</span>
            <span className="ft">{focus.name}</span>
          </span>
          <span className="cd">
            <b className="tnum">
              <CountUp to={left} />
            </b>
            <small>{t.daysLeft}</small>
          </span>
        </span>
        <span className="segs">
          {Array.from({ length: segN }, (_, k) => (
            <i key={k} className={k < on ? 'on' : ''} style={{ '--i': k } as React.CSSProperties} />
          ))}
        </span>
        <span className="fl">
          <span className="steps">{t.tasksDone(focus.doneCount, focus.taskCount)}</span>
          <span className="tnum">{focus.taskCount ? Math.round((focus.doneCount / focus.taskCount) * 100) : 0}%</span>
        </span>
        <span className="ff">
          <Avatars ids={[...focus.leadIds, ...focus.memberIds]} ring="var(--side)" />
          <span className="date tnum">
            <CalendarBlank className="icon" />
            {fmtMid(lang, focus.due)}
          </span>
        </span>
      </button>
    )
  }

  return (
    <div className="enter" style={{ display: 'contents' }}>
      <div className="head">
        <MenuButton />
      </div>
      <div {...A()} className="welcome a">
        <div>
          <h1>{t.welcome(s.me.name.split(' ')[0])}</h1>
          <div className="sub tnum">
            {fmtFull(lang, today)} · {t.sub(week.length, late.length)}
          </div>
        </div>
        <div className="grow" />
        <button className="pillbtn accent" onClick={() => s.openNewTask()}>
          <Plus className="icon" weight="bold" />
          {t.newTask}
        </button>
      </div>
      <div className="ov">
        {focusEl}
        <div className="tiles" style={focus ? undefined : { gridColumn: 'span 12' }}>
          {tile('', CalendarCheck, 'var(--t-blue)', 'var(--t-blue-i)', t.today, todayN, () => nav('/tasks'))}
          {tile('', Lightning, 'var(--t-violet)', 'var(--t-violet-i)', t.doing, doingN, () => nav('/tasks'))}
          {tile(late.length ? 'late' : '', Clock, 'var(--t-orange)', 'var(--t-orange-i)', t.late, late.length, () => nav('/tasks?view=list'))}
          {tile('', SealCheck, 'var(--t-green)', 'var(--t-green-i)', t.doneM, doneM, () => nav('/tasks'))}
        </div>

        <section className="panel c-week a" style={{ '--i': i++ } as React.CSSProperties}>
          <div className="panel-h">
            <h2>{t.week}</h2>
            <div className="grow" />
            <button className="sqbtn" onClick={() => nav('/tasks?view=cal')} aria-label={t.calendar}>
              <ArrowUpRight className="icon flip" />
            </button>
          </div>
          <div className="days">
            {Array.from({ length: 7 }, (_, k) => {
              const d = addDays(today, k)
              const n = open.filter((x) => x.due === d).length
              return (
                <button
                  key={d}
                  className={`dpill ${n ? 'has' : ''}`}
                  aria-pressed={day === k}
                  onClick={() => {
                    setDay(k)
                    setSwap((x) => x + 1)
                  }}
                >
                  <b className="tnum">{fromDay(d).getDate()}</b>
                  <small>{fmtWeekday(lang, d)}</small>
                  <i />
                </button>
              )
            })}
          </div>
          <div className={`dlist ${swap ? 'swap' : ''}`} key={swap}>
            {dayTasks.length ? dayTasks.map((x, k) => <TaskRow key={x.id} task={x} i={k} />) : <div className="nothing">{t.nothingDay}</div>}
          </div>
        </section>

        <section className="panel c-chart a" style={{ '--i': i++ } as React.CSSProperties}>
          <div className="panel-h">
            <h2>{t.completion}</h2>
            <div className="grow" />
            <span style={{ color: 'var(--muted)', fontSize: 13.5 }}>{t.lastWeek}</span>
          </div>
          <div className="bars">
            {series.map((x, k) => (
              <div className="barc" key={x.d}>
                <div className={`bar ${k === 6 ? 'today' : ''}`} style={{ height: `${Math.max(4, (x.n / mx) * 100)}%`, '--i': k } as React.CSSProperties}>
                  <b className="tnum">{x.n}</b>
                </div>
                <small>{fmtWeekday(lang, x.d)}</small>
              </div>
            ))}
          </div>
        </section>

        <section className="panel c-late a" style={{ '--i': i++ } as React.CSSProperties}>
          <div className="panel-h">
            <h2>{t.lateList}</h2>
            <span className="tnum" style={{ color: 'var(--late)', fontSize: 21 }}>
              ({late.length})
            </span>
            <div className="grow" />
            <button className="sqbtn" onClick={() => nav('/tasks?view=list')} aria-label={t.lateList}>
              <ArrowUpRight className="icon flip" />
            </button>
          </div>
          <div className="dlist">{late.length ? late.map((x, k) => <TaskRow key={x.id} task={x} i={k} />) : <div className="nothing">{t.noLate}</div>}</div>
        </section>

        <section className="panel c-team a" style={{ '--i': i++ } as React.CSSProperties}>
          <div className="panel-h">
            <h2>{t.split}</h2>
          </div>
          {split.length ? (
            <>
              <div className="split">
                {split.map((x, k) => (
                  <span key={x.c.id} style={{ flex: x.n, background: TONE[x.c.tone][2], '--i': k } as React.CSSProperties} />
                ))}
              </div>
              <div className="legend">
                {split.map((x) => (
                  <div key={x.c.id}>
                    <b className="tnum">
                      <i style={{ background: TONE[x.c.tone][2] }} />
                      {Math.round((x.n / tot) * 100)}%
                    </b>
                    <small>
                      {x.c.name} ·{' '}
                      <span className="tnum">
                        {x.n} {t.open}
                        {x.lt > 0 && (
                          <>
                            , <span style={{ color: 'var(--late)' }}>{x.lt} {t.lateS}</span>
                          </>
                        )}
                      </span>
                    </small>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="nothing">{t.noOpen}</div>
          )}
        </section>
      </div>
    </div>
  )
}
