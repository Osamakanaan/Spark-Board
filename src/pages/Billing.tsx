import { ArrowCounterClockwise, CalendarBlank, CalendarCheck, CurrencyDollar, Pause, Play, Plus, Receipt, Wallet, WarningCircle, type Icon } from '@phosphor-icons/react'
import { useEffect, useState, type CSSProperties } from 'react'
import { daysBetween, dueState, fromDay } from '../../shared/dates'
import type { Billing, BillingCycle, Payment, Subscription, Tone } from '../../shared/types'
import { Swatches } from '../components/Modals'
import { DatePicker, Dropdown } from '../components/Pickers'
import { Seg } from '../components/Seg'
import { Keep, Sheet } from '../components/Sheet'
import { PageHead } from '../components/Shell'
import { Avatar, CountUp, Empty, Skeleton, TONE } from '../components/ui'
import { api, errCode } from '../lib/api'
import { fmtFull, fmtMoney, fmtMonth, fmtShort } from '../lib/format'
import { useStore } from '../store'

const monthly = (s: Subscription) => (s.cycle === 'yearly' ? Math.round(s.amount / 12) : s.amount)
const total = (list: { amount: number }[]) => list.reduce((n, x) => n + x.amount, 0)
const at = (i: number) => ({ '--i': i }) as CSSProperties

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
        <i style={{ background: 'var(--faint)' }} />
        {t.stopped}
      </span>
    )
  const s = dueState(sub.renewsOn, false, today)
  const extra = s.kind === 'late' ? t.dLate(s.days, true) : s.kind === 'today' ? t.dToday : s.kind === 'soon' ? t.rIn(s.days) : ''
  const Ico = s.kind === 'late' ? WarningCircle : CalendarBlank
  return (
    <span key={sub.renewsOn} className={`date ${s.kind} tnum`} title={fmtFull(lang, sub.renewsOn)}>
      <Ico className="icon" weight={s.kind === 'late' ? 'fill' : 'regular'} />
      {fmtShort(lang, sub.renewsOn)}
      {extra && <span className="sub">{extra}</span>}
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
  const people = s.people.filter((p) => p.active || p.id === sub?.payerId)

  const send = async (body: Record<string, unknown>, msg: string) => {
    setBusy(true)
    try {
      const r = await api<{ subscription: Subscription }>(sub ? `/billing/subscriptions/${sub.id}` : '/billing/subscriptions', { method: sub ? 'PATCH' : 'POST', body })
      onSaved(r.subscription, msg)
    } catch (err) {
      const c = errCode(err)
      if (c === 'amount_required') setErrs({ a: true })
      else s.toast(t.errors[c])
      setBusy(false)
    }
  }
  const submit = () => {
    const n = Number(amount.replace(',', '.'))
    const bad = { n: !name.trim(), a: !(n > 0), r: !renewsOn }
    setErrs(bad)
    if (bad.n || bad.a || bad.r) return
    send({ name: name.trim(), amount: n, cycle, renewsOn, payerId, tone, note: note.trim() }, sub ? t.tSaved : t.tSubAdded)
  }

  return (
    <Sheet
      title={sub ? t.editSub : t.newSub}
      label={sub ? t.editSub : t.newSub}
      onClose={onClose}
      onSubmit={submit}
      footer={
        <>
          <button className="pillbtn accent" type="submit" disabled={busy}>
            {!sub && <Plus className="icon" weight="bold" />}
            {sub ? t.save : t.create}
          </button>
          {sub && (
            <button className="pillbtn soft end" type="button" disabled={busy} onClick={() => send({ active: !sub.active }, sub.active ? t.tStopped : t.tSaved)}>
              {sub.active ? <Pause className="icon" weight="fill" /> : <Play className="icon" weight="fill" />}
              {sub.active ? t.stopSub : t.resumeSub}
            </button>
          )}
        </>
      }
    >
      <div className={`field ${errs.n ? 'bad' : ''}`}>
        <label htmlFor="b-name">{t.service}</label>
        <input id="b-name" dir="auto" data-first placeholder={t.servicePh} autoComplete="off" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} />
        {errs.n && <span className="err">{t.errName}</span>}
      </div>
      <div className="g2">
        <div className={`field ${errs.a ? 'bad' : ''}`}>
          <label htmlFor="b-amount">{t.amount}</label>
          <span className="money-in" dir="ltr">
            <CurrencyDollar className="icon" weight="bold" />
            <input id="b-amount" className="tnum" inputMode="decimal" placeholder="0.00" autoComplete="off" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.,]/g, ''))} />
          </span>
          {errs.a && <span className="err">{t.errAmount}</span>}
        </div>
        <div className="field">
          <span className="label">{t.cycle}</span>
          <Seg<BillingCycle>
            className="track"
            label={t.cycle}
            value={cycle}
            onChange={setCycle}
            options={[
              { v: 'monthly', label: t.monthly },
              { v: 'yearly', label: t.yearly },
            ]}
          />
        </div>
        <div className={`field ${errs.r ? 'bad' : ''}`}>
          <span className="label">{t.renewsOn}</span>
          <DatePicker value={renewsOn} min={sub ? undefined : today} onChange={setRenewsOn} className="full" label={t.renewsOn} />
          {errs.r && <span className="err">{t.errRenew}</span>}
        </div>
        <div className="field">
          <span className="label">{t.payer}</span>
          <Dropdown className="full" value={payerId} options={people.map((p) => ({ v: p.id, label: p.name, who: p.id }))} onChange={setPayerId} label={t.payer} />
        </div>
      </div>
      <div className="field">
        <span className="label">{t.color}</span>
        <Swatches value={tone} onChange={setTone} />
      </div>
      <div className="field">
        <label htmlFor="b-note">{t.note}</label>
        <input id="b-note" dir="auto" placeholder={t.notePh} autoComplete="off" value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} />
      </div>
    </Sheet>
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

  const subs = data?.subscriptions ?? []
  const live = subs.filter((x) => x.active).sort((a, b) => a.renewsOn.localeCompare(b.renewsOn))
  const off = subs.filter((x) => !x.active)
  const perMonth = live.reduce((n, x) => n + monthly(x), 0)
  const soon = live.filter((x) => daysBetween(today, x.renewsOn) <= 7)
  const paid = (data?.payments ?? []).filter((p) => p.paidOn.slice(0, 7) === today.slice(0, 7))
  const payers = s.people
    .map((p) => {
      const mine = live.filter((x) => x.payerId === p.id)
      return { p, n: mine.length, sum: mine.reduce((a, x) => a + monthly(x), 0) }
    })
    .filter((x) => x.n)
    .sort((a, b) => b.sum - a.sum)

  const putSub = (row: Subscription) =>
    setData((d) => d && { ...d, subscriptions: d.subscriptions.some((x) => x.id === row.id) ? d.subscriptions.map((x) => (x.id === row.id ? row : x)) : [...d.subscriptions, row] })

  const undo = async (p: Payment) => {
    try {
      const r = await api<{ subscription: Subscription | null }>(`/billing/payments/${p.id}`, { method: 'DELETE' })
      if (r.subscription) putSub(r.subscription)
      setData((d) => d && { ...d, payments: d.payments.filter((y) => y.id !== p.id) })
      s.toast(t.tUndone)
    } catch (err) {
      s.toast(t.errors[errCode(err)])
    }
  }
  const pay = async (x: Subscription) => {
    if (paying[x.id]) return
    const clear = () => setPaying(({ [x.id]: _, ...rest }) => rest)
    setPaying((p) => ({ ...p, [x.id]: 'busy' }))
    try {
      const r = await api<{ subscription: Subscription; payment: Payment }>(`/billing/subscriptions/${x.id}/pay?today=${today}`, { body: {} })
      setPaying((p) => ({ ...p, [x.id]: 'done' }))
      s.toast(t.tPaid(x.name), { label: t.undo, run: () => undo(r.payment) })
      // The row moves to its next renewal only after the tick has been seen.
      setTimeout(() => {
        clear()
        putSub(r.subscription)
        setData((d) => d && { ...d, payments: [r.payment, ...d.payments] })
      }, 1100)
    } catch (err) {
      clear()
      s.toast(t.errors[errCode(err)])
    }
  }

  const tile = (i: number, Ico: Icon, hue: 'accent' | 'soon' | 'ok', label: string, cents: number, unit: string) => (
    <div className="tile a" style={{ ...at(i), '--tint': `var(--${hue === 'accent' ? 'glow' : hue})` } as CSSProperties}>
      <span className="th">
        <span className="ic" style={{ background: `var(--${hue}-soft)`, color: `var(--${hue}-ink)` }}>
          <Ico className="icon" weight="fill" />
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

  const row = (x: Subscription) => {
    const st = paying[x.id]
    return (
      <div key={x.id} className={`subrow ${x.active ? '' : 'off'}`}>
        <button type="button" className="sname" onClick={() => setEditing(x)}>
          <i style={{ background: TONE[x.tone][2] }} />
          <span>
            <b dir="auto">{x.name}</b>
            {x.note && <small dir="auto">{x.note}</small>}
          </span>
        </button>
        <span className="spayer">
          <Avatar id={x.payerId} size={28} />
          <span>{s.person(x.payerId)?.name}</span>
        </span>
        <span className="sdate">
          <RenewChip sub={x} />
        </span>
        <span className="samt tnum">
          <span>
            <b dir="ltr">{fmtMoney(x.amount)}</b> <small>{x.cycle === 'yearly' ? t.perYr : t.perMo}</small>
          </span>
          {x.cycle === 'yearly' && <span className="eq">{t.yearlyEq(fmtMoney(monthly(x)))}</span>}
        </span>
        {x.active ? (
          <button type="button" className={`paybtn ${st === 'done' ? 'done' : ''}`} aria-label={`${t.markPaid}: ${x.name}`} title={t.markPaid} disabled={!!st} onClick={() => pay(x)}>
            {st === 'done' ? <Tick /> : <CalendarCheck className="icon" />}
            <span>{t.markPaid}</span>
          </button>
        ) : (
          <span className="paybtn-gap" />
        )}
      </div>
    )
  }

  return (
    <div className="enter">
      <PageHead title={t.billing} action={{ label: t.newSub, run: () => setEditing('new') }} />
      {!data ? (
        <Skeleton rows={6} className="cards" />
      ) : (
        <>
          <p className="bsub tnum a" style={at(1)}>
            {t.bSub(live.length, soon.length)}
          </p>
          <div className="btiles">
            {tile(2, Wallet, 'accent', t.perMonth, perMonth, t.perMo)}
            {tile(3, CalendarBlank, 'soon', t.dueWeek, total(soon), t.subsN(soon.length))}
            {tile(4, Receipt, 'ok', t.paidMonth, total(paid), fmtMonth(lang, fromDay(today)))}
          </div>

          <section className="panel a" style={at(5)}>
            <div className="panel-h">
              <h2>
                {t.subs} <span className="tnum">({live.length})</span>
              </h2>
            </div>
            {!subs.length && <Empty>{t.noSubs}</Empty>}
            <div className="subs">
              {live.map(row)}
              {off.length > 0 && <h3 className="subs-sep">{t.stopped}</h3>}
              {off.map(row)}
            </div>
          </section>

          <div className="bside">
            <section className="panel a" style={at(6)}>
              <div className="panel-h">
                <h2>{t.whoPays}</h2>
              </div>
              {payers.length ? (
                <>
                  <div className="split" aria-hidden="true">
                    {payers.map((x, k) => (
                      <span key={x.p.id} style={{ flexGrow: x.sum, background: x.p.color, '--i': k } as CSSProperties} />
                    ))}
                  </div>
                  <div className="payers">
                    {payers.map((x) => (
                      <div key={x.p.id} className="payer-row">
                        <Avatar id={x.p.id} size={38} />
                        <span className="who">
                          <b>{x.p.name}</b>
                          <small>
                            <i style={{ background: x.p.color }} />
                            {t.subsN(x.n)}
                          </small>
                        </span>
                        <span className="pv tnum">
                          <b dir="ltr">{fmtMoney(x.sum)}</b>
                          <small>{t.share(Math.round((x.sum / (perMonth || 1)) * 100))}</small>
                        </span>
                      </div>
                    ))}
                  </div>
                </>
              ) : (
                <p className="nothing">{t.nobodyPays}</p>
              )}
            </section>

            <section className="panel a" style={at(7)}>
              <div className="panel-h">
                <h2>{t.recentPays}</h2>
              </div>
              {data.payments.length ? (
                <div className="payers">
                  {data.payments.slice(0, 6).map((p) => {
                    const x = subs.find((y) => y.id === p.subscriptionId)
                    return (
                      <div key={p.id} className="payer-row">
                        <span className="cdot" style={{ background: x ? TONE[x.tone][2] : 'var(--faint)' }} />
                        <span className="who">
                          <b dir="auto">{x?.name}</b>
                          <small className="tnum">
                            <bdi>{s.person(p.payerId)?.name}</bdi> · {fmtShort(lang, p.paidOn)}
                          </small>
                        </span>
                        <span className="pv tnum">
                          <b dir="ltr">{fmtMoney(p.amount)}</b>
                        </span>
                        {(p.createdBy === s.me.id || s.me.role === 'admin') && (
                          <button type="button" className="ibtn sm undo" onClick={() => undo(p)} aria-label={`${t.undo}: ${x?.name}`} title={t.undo}>
                            <ArrowCounterClockwise className="icon" weight="bold" />
                          </button>
                        )}
                      </div>
                    )
                  })}
                </div>
              ) : (
                <p className="nothing">{t.noPays}</p>
              )}
            </section>
          </div>
        </>
      )}

      <Keep value={editing}>
        {(v) => (
          <SubModal
            sub={v === 'new' ? null : v}
            onClose={() => setEditing(null)}
            onSaved={(x, msg) => {
              putSub(x)
              setEditing(null)
              s.toast(msg)
            }}
          />
        )}
      </Keep>
    </div>
  )
}
