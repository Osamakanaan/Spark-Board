import { Camera, CaretDown, DotsThree, Plus, Power, ShieldCheck, Trash } from '@phosphor-icons/react'
import { useEffect, useState, type CSSProperties } from 'react'
import { dueState } from '../../shared/dates'
import type { Bootstrap, Person, Role } from '../../shared/types'
import { Ticks } from '../components/Fuse'
import { usePhoto } from '../components/Photo'
import { usePopover } from '../components/Pickers'
import { Seg } from '../components/Seg'
import { Keep, Sheet } from '../components/Sheet'
import { PageHead } from '../components/Shell'
import { Rows, sorter } from '../components/TaskViews'
import { Avatar, Due, everyone } from '../components/ui'
import { api, errCode } from '../lib/api'
import { fmtDateTime, fmtLastSeen, isRecentlySeen } from '../lib/format'
import { useStore } from '../store'

const COLORS = ['#ff7a1a', '#4f7df0', '#e2508f', '#22b07a', '#8a63f0', '#1fa7b8', '#e8b400', '#5b5b66']

function AddPerson({ onClose }: { onClose: () => void }) {
  const s = useStore()
  const { t } = s
  const [form, setForm] = useState({ name: '', email: '', password: '', role: 'member' as Role, color: COLORS[1] })
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (p: Partial<typeof form>) => setForm((f) => ({ ...f, ...p }))
  const submit = async () => {
    setErr('')
    setBusy(true)
    try {
      const r = await api<{ person: Person }>('/people', { body: { ...form, lang: s.lang } })
      s.setBoot((b) => ({ ...b, people: [...b.people, r.person].sort((a, b) => a.name.localeCompare(b.name)) }))
      s.toast(t.tSaved)
      onClose()
    } catch (x) {
      setErr(t.errors[errCode(x)])
    } finally {
      setBusy(false)
    }
  }
  return (
    <Sheet
      title={t.addPerson}
      label={t.addPerson}
      onClose={onClose}
      onSubmit={submit}
      footer={
        <button className="btn primary lg" type="submit" disabled={busy || !form.name.trim() || !form.email.trim() || !form.password}>
          <Plus className="icon" weight="bold" />
          {t.add}
        </button>
      }
    >
      <div className="field">
        <label htmlFor="pp-name">{t.name}</label>
        <input id="pp-name" dir="auto" data-first value={form.name} onChange={(e) => set({ name: e.target.value })} maxLength={80} autoComplete="off" />
      </div>
      <div className="field">
        <label htmlFor="pp-email">{t.email}</label>
        <input id="pp-email" type="email" dir="ltr" value={form.email} onChange={(e) => set({ email: e.target.value })} autoComplete="off" />
      </div>
      <div className="field">
        <label htmlFor="pp-pw">{t.startPw}</label>
        <input id="pp-pw" dir="ltr" value={form.password} onChange={(e) => set({ password: e.target.value })} autoComplete="new-password" />
        <small>{t.startPwNote}</small>
      </div>
      <div className="field">
        <span className="label">{t.role}</span>
        <Seg<Role>
          className="wide"
          label={t.role}
          value={form.role}
          onChange={(role) => set({ role })}
          options={[
            { v: 'member', label: t.member },
            { v: 'admin', label: t.admin },
          ]}
        />
      </div>
      <div className="field">
        <span className="label">{t.color}</span>
        <div className="swatches" role="group" aria-label={t.color}>
          {COLORS.map((c) => (
            <button key={c} type="button" style={{ background: c }} aria-pressed={form.color === c} aria-label={c} onClick={() => set({ color: c })} />
          ))}
        </div>
      </div>
      {err && <p className="warn">{err}</p>}
    </Sheet>
  )
}

function PersonMenu({ p }: { p: Person }) {
  const s = useStore()
  const { t } = s
  const { open, setOpen, btn, close, render } = usePopover()
  const photo = usePhoto(p.id)
  const self = p.id === s.me.id
  const manage = s.me.role === 'admin' && !self
  if (!manage && !self) return <span className="ico" aria-hidden="true" />

  const change = async (body: Partial<Pick<Person, 'role' | 'active'>>) => {
    try {
      const r = await api<{ person: Person }>(`/people/${p.id}`, { method: 'PATCH', body })
      s.setBoot((b) => ({ ...b, people: b.people.map((x) => (x.id === p.id ? r.person : x)) }))
      s.toast(t.tSaved)
    } catch (e) {
      s.toast(t.errors[errCode(e)])
    }
  }
  const item = (Ico: typeof Camera, label: string, run: () => void, cls = '') => (
    <button
      type="button"
      className={`opt ${cls}`}
      onClick={() => {
        close(false)
        run()
      }}
    >
      <Ico className="icon" />
      <span>{label}</span>
    </button>
  )
  return (
    <>
      {photo.input}
      <button type="button" ref={btn} className="ico" disabled={photo.busy} aria-haspopup="menu" aria-expanded={open} aria-label={`${t.personMenu}: ${p.name}`} title={t.personMenu} onClick={() => setOpen(!open)}>
        <DotsThree className="icon" weight="bold" />
      </button>
      {render(
        <>
          {item(Camera, p.photoUrl ? t.changePhoto : t.uploadPhoto, photo.pick)}
          {p.photoUrl && item(Trash, t.removePhoto, photo.remove)}
          {manage && item(ShieldCheck, p.role === 'admin' ? t.makeMember : t.makeAdmin, () => change({ role: p.role === 'admin' ? 'member' : 'admin' }))}
          {manage && item(Power, p.active ? t.turnOff : t.turnOn, () => change({ active: !p.active }), p.active ? 'risk' : '')}
        </>,
        'menu',
      )}
    </>
  )
}

/** One person: how much is on them and what is next. Opens to show the tasks themselves. */
function PersonRow({ p, now }: { p: Person; now: number }) {
  const s = useStore()
  const { t, lang, today } = s
  const [shown, setShown] = useState(false)
  const open = s.tasks.filter((x) => x.status !== 'done' && everyone(x).includes(p.id)).sort(sorter('due'))
  const late = open.filter((x) => dueState(x.due, false, today).kind === 'late').length
  const seen = p.lastSeenAt !== undefined
  return (
    <div className={`person ${p.active ? '' : 'off'} ${shown ? 'open' : ''}`}>
      <div className="person-r">
        <Avatar id={p.id} size={48} online={isRecentlySeen(p.lastSeenAt, now)} />
        <button type="button" className="person-n" aria-expanded={shown} disabled={!open.length} onClick={() => setShown(!shown)}>
          <b>
            {p.name}
            {p.id === s.me.id && <i className="st">{t.you}</i>}
            {p.role === 'admin' && <i className="st">{t.admin}</i>}
            {!p.active && <i className="st">{t.off}</i>}
          </b>
          <small className="tnum" title={seen && p.lastSeenAt ? fmtDateTime(lang, p.lastSeenAt) : undefined}>
            {seen ? fmtLastSeen(lang, t, p.lastSeenAt, now) : <bdi>{p.email}</bdi>}
          </small>
        </button>
        <span className="person-l">
          <Ticks tasks={open} />
          <small className="tnum">
            {t.openTasks(open.length)}
            {late > 0 && <em> · {t.lateTasks(late)}</em>}
          </small>
        </span>
        <span className="person-d">{open.length > 0 && late === 0 && <Due due={open[0].due} done={false} />}</span>
        <CaretDown className={`icon car ${open.length ? '' : 'hide'}`} weight="bold" />
        <PersonMenu p={p} />
      </div>
      {shown && (
        <div className="person-t">
          <Rows tasks={open} />
        </div>
      )}
    </div>
  )
}

export default function Team() {
  const s = useStore()
  const { t, setBoot } = s
  const [adding, setAdding] = useState(false)
  const [now, setNow] = useState(() => Date.now())
  const admin = s.me.role === 'admin'

  // Admins see who is around, so the list is asked for again when the page opens.
  useEffect(() => {
    if (!admin) return
    let live = true
    api<Bootstrap>('/bootstrap')
      .then((b) => live && setBoot((prev) => ({ ...prev, people: b.people })))
      .catch(() => {})
    const id = setInterval(() => setNow(Date.now()), 60_000)
    return () => {
      live = false
      clearInterval(id)
    }
  }, [admin, setBoot])

  const people = [...s.people].sort((a, b) => Number(b.active) - Number(a.active))
  return (
    <div className="enter">
      <PageHead title={t.team} count={s.people.filter((p) => p.active).length}>
        {admin && (
          <button type="button" className="btn dark act" onClick={() => setAdding(true)} aria-label={t.addPerson}>
            <Plus className="icon" weight="bold" />
            <span>{t.addPerson}</span>
          </button>
        )}
      </PageHead>
      <section className="box people a" style={{ '--i': 1 } as CSSProperties}>
        {people.map((p) => (
          <PersonRow key={p.id} p={p} now={now} />
        ))}
      </section>
      <Keep value={adding}>{() => <AddPerson onClose={() => setAdding(false)} />}</Keep>
    </div>
  )
}
