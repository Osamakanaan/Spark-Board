import { ArrowCounterClockwise, Check, Pause, Play, Plus } from '@phosphor-icons/react'
import { useEffect, useState, type CSSProperties, type ReactNode } from 'react'
import { daysBetween, fromDay } from '../../shared/dates'
import type { Billing, BillingCycle, Payment, Subscription, Tone } from '../../shared/types'
import { Swatches } from '../components/Modals'
import { DatePicker, Dropdown } from '../components/Pickers'
import { Seg } from '../components/Seg'
import { Keep, Sheet } from '../components/Sheet'
import { PageHead } from '../components/Shell'
import { span } from '../components/TaskViews'
import { Avatar, CountUp, Due, Skeleton, TONE } from '../components/ui'
import { api, errCode } from '../lib/api'
import { burstFrom } from '../lib/burst'
import { fmtLong, fmtMoney, fmtMonthName, fmtShort } from '../lib/format'
import { useIsPhone } from '../lib/hooks'
import { useStore } from '../store'

const monthly = (s: Subscription) => (s.cycle === 'yearly' ? Math.round(s.amount / 12) : s.amount)
const total = (list: { amount: number }[]) => list.reduce((n, x) => n + x.amount, 0)

function Money({ cents }: { cents: number }) {
  return <bdi className="tnum">{fmtMoney(cents)}</bdi>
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
          <button className="btn primary lg" type="submit" disabled={busy}>
            {!sub && <Plus className="icon" weight="bold" />}
            {sub ? t.save : t.create}
          </button>
          {sub && (
            <button className="btn quiet end" type="button" disabled={busy} onClick={() => send({ active: !sub.active }, sub.active ? t.tStopped : t.tSaved)}>
              {sub.active ? <Pause className="icon" /> : <Play className="icon" />}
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
            <b>$</b>
            <input id="b-amount" className="tnum" inputMode="decimal" placeholder="0.00" autoComplete="off" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.,]/g, ''))} />
          </span>
          {errs.a && <span className="err">{t.errAmount}</span>}
        </div>
        <div className="field">
          <span className="label">{t.cycle}</span>
          <Seg<BillingCycle>
            className="wide"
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
        <label htmlFor="b-note">{t.note}</label>
        <input id="b-note" dir="auto" placeholder={t.notePh} autoComplete="off" value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} />
      </div>
      <div className="field">
        <span className="label">{t.color}</span>
        <Swatches value={tone} onChange={setTone} />
      </div>
    </Sheet>
  )
}

/** The days ahead and what each one costs: a taller bar is a bigger charge. */
function Renewals({ subs }: { subs: Subscription[] }) {
  const { t, lang, today } = useStore()
  const phone = useIsPhone()
  const days = span(today, 0, phone ? 13 : 29)
  const due = days.map((d, k) => subs.filter((x) => x.renewsOn === d || (k === 0 && x.renewsOn < d)))
  const top = Math.max(1, ...due.map(total))
  return (
    <div className="renew">
      <h2>{t.renewals(days.length)}</h2>
      <div className="runway bars">
        {days.map((d, c) => {
          const sum = total(due[c])
          const late = due[c].some((x) => x.renewsOn < d)
          return (
            <span key={d} className={`rw ${c === 0 ? 'now' : ''}`} style={{ '--c': c } as CSSProperties} title={sum ? `${fmtLong(lang, d)}\n${due[c].map((x) => x.name).join('\n')}` : undefined}>
              <span className="rw-s">
                {sum > 0 && (
                  <>
                    <em>
                      <Money cents={sum} />
                    </em>
                    <i className={late ? 'late' : c === 0 ? 'today' : 'next'} style={{ '--h': sum / top } as CSSProperties} />
                  </>
                )}
              </span>
              <b className="tnum">{fromDay(d).getDate()}</b>
            </span>
          )
        })}
      </div>
    </div>
  )
}

function Panel({ title, i, children }: { title: string; i: number; children: ReactNode }) {
  return (
    <section className="box panel a" style={{ '--i': i } as CSSProperties}>
      <div className="panel-h">
        <h2>{title}</h2>
      </div>
      {children}
    </section>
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
  const pay = async (x: Subscription, btn: Element) => {
    if (paying[x.id]) return
    const clear = () => setPaying(({ [x.id]: _, ...rest }) => rest)
    setPaying((p) => ({ ...p, [x.id]: 'busy' }))
    try {
      const r = await api<{ subscription: Subscription; payment: Payment }>(`/billing/subscriptions/${x.id}/pay?today=${today}`, { body: {} })
      setPaying((p) => ({ ...p, [x.id]: 'done' }))
      burstFrom(btn)
      s.toast(t.tPaid(x.name), { label: t.undo, run: () => undo(r.payment) })
      // The row moves to its next renewal only after the tick has been seen.
      setTimeout(() => {
        clear()
        putSub(r.subscription)
        setData((d) => d && { ...d, payments: [r.payment, ...d.payments] })
      }, 900)
    } catch (err) {
      clear()
      s.toast(t.errors[errCode(err)])
    }
  }

  const row = (x: Subscription) => {
    const st = paying[x.id]
    return (
      <div key={x.id} className={`sub ${x.active ? '' : 'off'}`}>
        <button type="button" className="sub-n" onClick={() => setEditing(x)}>
          <i style={{ background: TONE[x.tone][2] }} />
          <span>
            <b dir="auto">{x.name}</b>
            {x.note && <small dir="auto">{x.note}</small>}
          </span>
        </button>
        <span className="sub-p">
          <Avatar id={x.payerId} />
          <span>{s.person(x.payerId)?.name}</span>
        </span>
        <span className="sub-d">{x.active ? <Due due={x.renewsOn} done={false} masc /> : <span className="due">{t.stopped}</span>}</span>
        <span className="sub-a">
          <b>
            <Money cents={x.amount} />
          </b>
          <small>{x.cycle === 'yearly' ? t.perYr : t.perMo}</small>
        </span>
        {x.active ? (
          <button type="button" className={`btn soft sm pay ${st ?? ''}`} aria-label={`${t.markPaid}: ${x.name}`} disabled={!!st} onClick={(e) => pay(x, e.currentTarget)}>
            <Check className="icon" weight="bold" />
            <span>{t.markPaid}</span>
          </button>
        ) : (
          <span className="pay" />
        )}
      </div>
    )
  }

  const figure = (cents: number, label: string, big = false) => (
    <div className={`fig money ${big ? 'big' : ''} ${fmtMoney(cents).length > 7 ? 'long' : ''}`}>
      <b dir="ltr" className="tnum">
        <CountUp to={cents} fmt={(n) => fmtMoney(n === cents ? n : Math.round(n / 100) * 100)} />
      </b>
      <span>{label}</span>
    </div>
  )

  return (
    <div className="enter">
      <PageHead title={t.billing}>
        <button type="button" className="btn dark act" onClick={() => setEditing('new')} aria-label={t.newSub}>
          <Plus className="icon" weight="bold" />
          <span>{t.newSub}</span>
        </button>
      </PageHead>

      {!data ? (
        <Skeleton rows={6} />
      ) : (
        <>
          <section className="hero a" style={{ '--i': 1 } as CSSProperties}>
            <div className="hero-h">
              {figure(perMonth, t.perMonth, true)}
              <span className="grow" />
              {figure(total(soon), t.dueWeek)}
              {figure(total(paid), t.paidMonth(fmtMonthName(lang, today)))}
            </div>
            <Renewals subs={live} />
          </section>
          <div className="cols">
            <section className="box subs a" style={{ '--i': 3 } as CSSProperties}>
              <h2 className="gh">
                {t.subs} <span className="tnum">{live.length}</span>
              </h2>
              {!subs.length && <p className="none">{t.noSubs}</p>}
              <div className="rows">{live.map(row)}</div>
              {off.length > 0 && <h3 className="gh sub-off">{t.stopped}</h3>}
              <div className="rows">{off.map(row)}</div>
            </section>
            <div className="cols-side">
              <Panel title={t.whoPays} i={4}>
                {payers.length ? (
                  <div className="payers">
                    {payers.map((x) => (
                      <div key={x.p.id} className="payer">
                        <Avatar id={x.p.id} size={34} />
                        <span>
                          <b>{x.p.name}</b>
                          <Money cents={x.sum} />
                        </span>
                        <i style={{ '--w': x.sum / payers[0].sum } as CSSProperties} />
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="none">{t.nobodyPays}</p>
                )}
              </Panel>
              <Panel title={t.recentPays} i={5}>
                {data.payments.length ? (
                  <div className="pays">
                    {data.payments.slice(0, 8).map((p) => (
                      <div key={p.id}>
                        <span>
                          <b dir="auto">{subs.find((x) => x.id === p.subscriptionId)?.name}</b>
                          <small className="tnum">
                            <bdi>{s.person(p.payerId)?.name}</bdi> · {fmtShort(lang, p.paidOn)}
                          </small>
                        </span>
                        <Money cents={p.amount} />
                        {(p.createdBy === s.me.id || s.me.role === 'admin') && (
                          <button type="button" className="ico sm" onClick={() => undo(p)} aria-label={t.undo} title={t.undo}>
                            <ArrowCounterClockwise className="icon" weight="bold" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="none">{t.noPays}</p>
                )}
              </Panel>
            </div>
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
