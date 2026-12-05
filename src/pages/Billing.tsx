import {
  ArrowCounterClockwise,
  CalendarBlank,
  CalendarCheck,
  CurrencyDollar,
  Pause,
  Play,
  Plus,
  Receipt,
  Wallet,
  WarningCircle,
  X,
} from '@phosphor-icons/react'
import { useEffect, useRef, useState } from 'react'
import { daysBetween, dueState, fromDay } from '../../shared/dates'
import { TONES, type Billing, type BillingCycle, type Payment, type Subscription, type Tone } from '../../shared/types'
import { DatePicker, Dropdown } from '../components/Pickers'
import { MenuButton } from '../components/Shell'
import { Avatar, CountUp, TONE } from '../components/ui'
import { api, errCode } from '../lib/api'
import { fmtFull, fmtMoney, fmtMonth, fmtShort } from '../lib/format'
import { useStore } from '../store'

const monthly = (s: Subscription) => (s.cycle === 'yearly' ? Math.round(s.amount / 12) : s.amount)

/** A small tick that draws itself once a payment is logged. */
function Tick() {
  return (
    <svg className="tick" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </svg>
  )
}

function RenewChip({ sub }: { sub: Subscription }) {
  const { t, lang, today } = useStore()
  if (!sub.active)
    return (
      <span className="stchip">
        <i style={{ background: 'var(--muted)' }} />
        {t.stopped}
      </span>
    )
  const s = dueState(sub.renewsOn, false, today)
  const extra = s.kind === 'late' ? t.rLate(s.days) : s.kind === 'today' ? t.dToday : s.kind === 'soon' ? t.rIn(s.days) : ''
  const Ico = s.kind === 'late' ? WarningCircle : CalendarBlank
  return (
    <span key={sub.renewsOn} className={`date ${s.kind} tnum`} title={fmtFull(lang, sub.renewsOn)}>
      <Ico className="icon" weight={s.kind === 'late' ? 'fill' : 'regular'} />
      {fmtShort(lang, sub.renewsOn)}
      {extra && <span className="sub">· {extra}</span>}
    </span>
  )
}

function SubModal({ sub, onClose, onSaved }: { sub: Subscription | null; onClose: () => void; onSaved: (s: Subscription, msg: string) => void }) {
  const s = useStore()
  const { t, today } = s
  const [name, setName] = useState(sub?.name ?? '')
  const [amount, setAmount] = useState(sub ? String(sub.amount / 100) : '')
  const [cycle, setCycle] = useState<BillingCycle>(sub?.cycle ?? 'monthly')
  const [renewsOn, setRenewsOn] = useState<string | null>(sub?.renewsOn ?? null)
  const [payerId, setPayerId] = useState(sub?.payerId ?? s.me.id)
  const [tone, setTone] = useState<Tone>(sub?.tone ?? 'orange')
  const [note, setNote] = useState(sub?.note ?? '')
  const [errs, setErrs] = useState<{ n?: boolean; a?: boolean; r?: boolean }>({})
  const [busy, setBusy] = useState(false)
  const ref = useRef<HTMLInputElement>(null)
  useEffect(() => {
    setTimeout(() => ref.current?.focus(), 40)
  }, [])

  const people = s.people.filter((p) => p.active || p.id === sub?.payerId)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    const n = Number(amount.replace(',', '.'))
    const bad = { n: !name.trim(), a: !(n > 0), r: !renewsOn }
    setErrs(bad)
    if (bad.n || bad.a || bad.r) return
    setBusy(true)
    try {
      const body = {
        name: name.trim(),
        amount: n,
        cycle,
        renewsOn,
        payerId,
        tone,
        note: note.trim(),
      }
      const r = sub
        ? await api<{ subscription: Subscription }>(`/billing/subscriptions/${sub.id}`, { method: 'PATCH', body })
        : await api<{ subscription: Subscription }>('/billing/subscriptions', {
            body,
          })
      onSaved(r.subscription, sub ? t.tSaved : t.tSubAdded)
    } catch (err) {
      const c = errCode(err)
      if (c === 'amount_required') setErrs({ a: true })
      else s.toast(t.errors[c])
      setBusy(false)
    }
  }

  const toggleActive = async () => {
    if (!sub) return
    setBusy(true)
    try {
      const r = await api<{ subscription: Subscription }>(`/billing/subscriptions/${sub.id}`, { method: 'PATCH', body: { active: !sub.active } })
      onSaved(r.subscription, sub.active ? t.tStopped : t.tSaved)
    } catch (err) {
      s.toast(t.errors[errCode(err)])
      setBusy(false)
    }
  }

  return (
    <>
      <div className="scrim on" onClick={onClose} />
      <div className="modal">
        <form className="box" onSubmit={submit} noValidate role="dialog" aria-label={sub ? t.editSub : t.newSub}>
          <div className="dh">
            <h2 style={{ fontSize: 21 }}>{sub ? t.editSub : t.newSub}</h2>
            <div className="grow" />
            <button type="button" className="ibtn" onClick={onClose} aria-label={t.close}>
              <X className="icon" weight="bold" />
            </button>
          </div>
          <div className="bd">
            <div className={`field ${errs.n ? 'bad' : ''}`}>
              <label htmlFor="b-name">{t.service}</label>
              <input
                id="b-name"
                ref={ref}
                placeholder={t.servicePh}
                autoComplete="off"
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={80}
              />
              {errs.n && <span className="err">{t.errName}</span>}
            </div>
            <div className="g2">
              <div className={`field ${errs.a ? 'bad' : ''}`}>
                <label htmlFor="b-amount">{t.amount}</label>
                <span className="money-in">
                  <CurrencyDollar className="icon" weight="bold" />
                  <input
                    id="b-amount"
                    className="tnum"
                    inputMode="decimal"
                    placeholder="0.00"
                    autoComplete="off"
                    dir="ltr"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value.replace(/[^\d.,]/g, ''))}
                  />
                </span>
                {errs.a && <span className="err">{t.errAmount}</span>}
              </div>
              <div className="field">
                <span className="label">{t.cycle}</span>
                <div className="choice" data-on={cycle === 'yearly' ? 2 : 1}>
                  <span className="thumb" />
                  <button type="button" aria-pressed={cycle === 'monthly'} onClick={() => setCycle('monthly')}>
                    {t.monthly}
                  </button>
                  <button type="button" aria-pressed={cycle === 'yearly'} onClick={() => setCycle('yearly')}>
                    {t.yearly}
                  </button>
                </div>
              </div>
            </div>
            <div className="g2">
              <div className={`field ${errs.r ? 'bad' : ''}`}>
                <span className="label">{t.renewsOn}</span>
                <DatePicker value={renewsOn} min={sub ? undefined : today} onChange={setRenewsOn} className="full" label={t.renewsOn} />
                {errs.r && <span className="err">{t.errRenew}</span>}
              </div>
              <div className="field">
                <span className="label">{t.payer}</span>
                <Dropdown
                  className="full"
                  value={payerId}
                  options={people.map((p) => ({
                    v: p.id,
                    label: p.name,
                    who: p.id,
                  }))}
                  onChange={setPayerId}
                  label={t.payer}
                />
              </div>
            </div>
            <div className="field">
              <span className="label">{t.color}</span>
              <div className="swatches light">
                {TONES.map((k) => (
                  <button
                    key={k}
                    type="button"
                    style={{ background: TONE[k][2] }}
                    aria-pressed={tone === k}
                    aria-label={k}
                    onClick={() => setTone(k)}
                  />
                ))}
              </div>
            </div>
            <div className="field">
              <label htmlFor="b-note">{t.note}</label>
              <input id="b-note" placeholder={t.notePh} autoComplete="off" value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} />
            </div>
          </div>
          <div className="df">
            <button className="pillbtn accent" type="submit" disabled={busy}>
              {!sub && <Plus className="icon" weight="bold" />}
              {sub ? t.save : t.create}
            </button>
            <button className="pillbtn line" type="button" onClick={onClose}>
              {t.cancel}
            </button>
            {sub && (
              <button className="pillbtn line" type="button" style={{ marginInlineStart: 'auto' }} disabled={busy} onClick={toggleActive}>
                {sub.active ? <Pause className="icon" weight="fill" /> : <Play className="icon" weight="fill" />}
                {sub.active ? t.stopSub : t.resumeSub}
              </button>
            )}
          </div>
        </form>
      </div>
    </>
  )
}

export default function BillingPage() {
  const s = useStore()
  const { t, lang, today } = s
  const [data, setData] = useState<Billing | null>(null)
  const [editing, setEditing] = useState<Subscription | 'new' | null>(null)
  const [paying, setPaying] = useState<Record<string, 'busy' | 'done'>>({})

  useEffect(() => {
    api<Billing>('/billing')
      .then(setData)
      .catch((err) => {
        setData({ subscriptions: [], payments: [] })
        s.toast(t.errors[errCode(err)])
      })
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!editing) return
    const key = (e: KeyboardEvent) => e.key === 'Escape' && setEditing(null)
    document.addEventListener('keydown', key)
    return () => document.removeEventListener('keydown', key)
  }, [editing])

  if (!data) return null

  const subs = data.subscriptions
  const live = subs.filter((x) => x.active).sort((a, b) => a.renewsOn.localeCompare(b.renewsOn))
  const off = subs.filter((x) => !x.active)
  const sub = (id: string) => subs.find((x) => x.id === id)
  const perMonth = live.reduce((n, x) => n + monthly(x), 0)
  const soon = live.filter((x) => daysBetween(today, x.renewsOn) <= 7)
  const soonSum = soon.reduce((n, x) => n + x.amount, 0)
  const paidMonth = data.payments.filter((p) => p.paidOn.slice(0, 7) === today.slice(0, 7)).reduce((n, p) => n + p.amount, 0)

  const payers = s.people
    .map((p) => {
      const mine = live.filter((x) => x.payerId === p.id)
      return {
        p,
        n: mine.length,
        sum: mine.reduce((a, x) => a + monthly(x), 0),
      }
    })
    .filter((x) => x.n)
    .sort((a, b) => b.sum - a.sum)

  const putSub = (row: Subscription) =>
    setData(
      (d) =>
        d && {
          ...d,
          subscriptions: d.subscriptions.some((x) => x.id === row.id)
            ? d.subscriptions.map((x) => (x.id === row.id ? row : x))
            : [...d.subscriptions, row],
        },
    )

  const pay = async (x: Subscription) => {
    if (paying[x.id]) return
    setPaying((p) => ({ ...p, [x.id]: 'busy' }))
    try {
      const r = await api<{ subscription: Subscription; payment: Payment }>(`/billing/subscriptions/${x.id}/pay?today=${today}`, { body: {} })
      setPaying((p) => ({ ...p, [x.id]: 'done' }))
      setData(
        (d) =>
          d && {
            subscriptions: d.subscriptions.map((y) => (y.id === x.id ? r.subscription : y)),
            payments: [r.payment, ...d.payments],
          },
      )
      s.toast(t.tPaid(x.name))
      setTimeout(() => setPaying(({ [x.id]: _, ...rest }) => rest), 1600)
    } catch (err) {
      setPaying(({ [x.id]: _, ...rest }) => rest)
      s.toast(t.errors[errCode(err)])
    }
  }

  const undo = async (p: Payment) => {
    try {
      const r = await api<{ subscription: Subscription | null }>(`/billing/payments/${p.id}`, { method: 'DELETE' })
      setData(
        (d) =>
          d && {
            subscriptions: r.subscription ? d.subscriptions.map((y) => (y.id === r.subscription!.id ? r.subscription! : y)) : d.subscriptions,
            payments: d.payments.filter((y) => y.id !== p.id),
          },
      )
      s.toast(t.tUndone)
    } catch (err) {
      s.toast(t.errors[errCode(err)])
    }
  }

  let i = 0
  const A = (cls = '') => ({
    className: `${cls} a`.trim(),
    style: { '--i': i++ } as React.CSSProperties,
  })

  const tile = (Icon: typeof Wallet, bg: string, fg: string, label: string, cents: number, unit: string) => (
    <div {...A('tile')}>
      <span className="th">
        <span className="ic" style={{ background: bg, color: fg }}>
          <Icon className="icon" weight="fill" />
        </span>
        {label}
      </span>
      <span className="tv">
        <b className="tnum" dir="ltr">
          <CountUp to={cents} fmt={(n) => fmtMoney(n === cents ? n : Math.round(n / 100) * 100)} />
        </b>
        <span>{unit}</span>
      </span>
    </div>
  )

  const row = (x: Subscription, k: number) => {
    const st = paying[x.id]
    const payer = s.person(x.payerId)
    return (
      <div
        key={x.id}
        className={`subrow a ${x.active ? '' : 'off'} ${st === 'done' ? 'paid' : ''}`}
        style={{ '--i': k } as React.CSSProperties}
        onClick={(e) => !(e.target as HTMLElement).closest('.paybtn') && setEditing(x)}
      >
        <button type="button" className="sname">
          <i style={{ background: TONE[x.tone][2] }} />
          <span>
            <b>{x.name}</b>
            {x.note && <small>{x.note}</small>}
          </span>
        </button>
        <span className="spayer">
          <Avatar id={x.payerId} />
          <span>{payer?.name}</span>
        </span>
        <span className="sdate">
          <RenewChip sub={x} />
        </span>
        <span className="samt tnum">
          <span>
            <b dir="ltr">{fmtMoney(x.amount)}</b>
            <small>{x.cycle === 'yearly' ? t.perYr : t.perMo}</small>
          </span>
          {x.cycle === 'yearly' && <span className="eq">{t.yearlyEq(fmtMoney(monthly(x)))}</span>}
        </span>
        {x.active ? (
          <button
            type="button"
            className={`paybtn ${st === 'done' ? 'done' : ''}`}
            aria-label={t.markPaid}
            disabled={st === 'busy'}
            onClick={() => pay(x)}
          >
            {st === 'done' ? <Tick /> : <CalendarCheck className="icon" />}
            <span>{t.markPaid}</span>
          </button>
        ) : (
          <span className="paybtn-gap" />
        )}
      </div>
    )
  }

  const canUndo = (p: Payment) => p.createdBy === s.me.id || s.me.role === 'admin'
  const tot = perMonth || 1

  return (
    <div className="enter" style={{ display: 'contents' }}>
      <div {...A('head')}>
        <MenuButton />
        <h1>{t.billing}</h1>
        <div className="grow" />
        <button className="pillbtn accent" onClick={() => setEditing('new')}>
          <Plus className="icon" weight="bold" />
          {t.newSub}
        </button>
      </div>
      <div {...A('bsub tnum')}>{t.bSub(live.length, soon.length)}</div>

      <div className="btiles">
        {tile(Wallet, 'var(--accent-soft)', 'var(--accent-ink)', t.perMonth, perMonth, t.perMo)}
        {tile(CalendarBlank, 'var(--soon-soft)', 'var(--soon-ink)', t.dueWeek, soonSum, t.subsN(soon.length))}
        {tile(Receipt, 'var(--ok-soft)', 'var(--ok-ink)', t.paidMonth, paidMonth, fmtMonth(lang, fromDay(today)))}
      </div>

      <section {...A('panel bsubs-panel')}>
        <div className="panel-h">
          <h2>{t.subs}</h2>
          <span className="n tnum" style={{ color: 'var(--muted)' }}>
            {live.length}
          </span>
        </div>
        {!subs.length && <div className="empty">{t.noSubs}</div>}
        <div className="subs">
          {live.map((x, k) => row(x, k))}
          {off.length > 0 && <div className="subs-sep">{t.stopped}</div>}
          {off.map((x, k) => row(x, live.length + k))}
        </div>
      </section>

      <div className="bside">
        <section {...A('panel')}>
          <div className="panel-h">
            <h2>{t.whoPays}</h2>
          </div>
          {payers.length ? (
            <>
              <div className="split">
                {payers.map((x, k) => (
                  <span
                    key={x.p.id}
                    style={
                      {
                        width: `${(x.sum / tot) * 100}%`,
                        background: x.p.color,
                        '--i': k,
                      } as React.CSSProperties
                    }
                  />
                ))}
              </div>
              <div className="payers">
                {payers.map((x) => (
                  <div key={x.p.id} className="payer-row">
                    <Avatar id={x.p.id} />
                    <span className="pn">
                      <b>{x.p.name}</b>
                      <small>{t.subsN(x.n)}</small>
                    </span>
                    <span className="pv tnum">
                      <b dir="ltr">{fmtMoney(x.sum)}</b>
                      <small>{t.share(Math.round((x.sum / tot) * 100))}</small>
                    </span>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="nothing">{t.nobodyPays}</div>
          )}
        </section>

        <section {...A('panel')}>
          <div className="panel-h">
            <h2>{t.recentPays}</h2>
          </div>
          {data.payments.length ? (
            <div className="plist">
              {data.payments.slice(0, 8).map((p) => {
                const x = sub(p.subscriptionId)
                return (
                  <div key={p.id} className="pay-row">
                    <i
                      style={{
                        background: x ? TONE[x.tone][2] : 'var(--muted)',
                      }}
                    />
                    <span className="pn">
                      <b>{x?.name}</b>
                      <small className="tnum">
                        {s.person(p.payerId)?.name} · {fmtShort(lang, p.paidOn)}
                      </small>
                    </span>
                    <b className="tnum" dir="ltr">
                      {fmtMoney(p.amount)}
                    </b>
                    {canUndo(p) && (
                      <button type="button" className="undo" onClick={() => undo(p)} aria-label={t.undo} title={t.undo}>
                        <ArrowCounterClockwise className="icon" weight="bold" />
                      </button>
                    )}
                  </div>
                )
              })}
            </div>
          ) : (
            <div className="nothing">{t.noPays}</div>
          )}
        </section>
      </div>

      {editing && (
        <SubModal
          sub={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={(row, msg) => {
            putSub(row)
            setEditing(null)
            s.toast(msg)
          }}
        />
      )}
    </div>
  )
}
