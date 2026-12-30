import { Bell, BellSlash, Camera, DownloadSimple, PaperPlaneTilt, Plus, Trash } from '@phosphor-icons/react'
import { useEffect, useRef, useState } from 'react'
import { dueState } from '../../shared/dates'
import type { Bootstrap, Me, Person, Role } from '../../shared/types'
import { Dropdown } from '../components/Pickers'
import { MenuButton } from '../components/Shell'
import { Avatar } from '../components/ui'
import { api, errCode } from '../lib/api'
import { fmtDateTime, fmtLastSeen, isRecentlySeen } from '../lib/format'
import {
  canPromptInstall,
  disablePush,
  enablePush,
  getPushSubscription,
  isIosSafari,
  isStandalone,
  onInstallChange,
  promptInstall,
  pushSupported,
  sendTestPush,
} from '../lib/pwa'
import { useStore } from '../store'

const COLORS = ['#ff7a1a', '#4f7df0', '#e2508f', '#22b07a', '#8a63f0', '#1fa7b8', '#e8b400', '#5b5b66']
const MAX_PHOTO_BYTES = 5 * 1024 * 1024
const PHOTO_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif'])

function AddPerson({ onDone }: { onDone: () => void }) {
  const s = useStore()
  const { t } = s
  const [form, setForm] = useState({ name: '', email: '', password: '', role: 'member' as Role, color: COLORS[1] })
  const [err, setErr] = useState('')
  const set = (p: Partial<typeof form>) => setForm((f) => ({ ...f, ...p }))
  return (
    <form
      className="panel a"
      style={{ maxWidth: 820 }}
      onSubmit={async (e) => {
        e.preventDefault()
        setErr('')
        try {
          const r = await api<{ person: Person }>('/people', { body: { ...form, lang: s.lang } })
          s.setBoot((b) => ({ ...b, people: [...b.people, r.person].sort((a, b) => a.name.localeCompare(b.name)) }))
          s.toast(t.tSaved)
          onDone()
        } catch (x) {
          setErr(t.errors[errCode(x)])
        }
      }}
    >
      <div className="panel-h">
        <h2>{t.addPerson}</h2>
      </div>
      {err && <div className="field bad"><span className="err">{err}</span></div>}
      <div className="g2">
        <div className="field">
          <label htmlFor="pp-name">{t.name}</label>
          <input id="pp-name" value={form.name} onChange={(e) => set({ name: e.target.value })} maxLength={80} autoComplete="off" />
        </div>
        <div className="field">
          <label htmlFor="pp-email">{t.email}</label>
          <input id="pp-email" type="email" dir="ltr" value={form.email} onChange={(e) => set({ email: e.target.value })} autoComplete="off" />
        </div>
      </div>
      <div className="g2">
        <div className="field">
          <label htmlFor="pp-pw">{t.startPw}</label>
          <input id="pp-pw" dir="ltr" value={form.password} onChange={(e) => set({ password: e.target.value })} autoComplete="new-password" />
          <span className="note">{t.startPwNote}</span>
        </div>
        <div className="field">
          <span className="label">{t.role}</span>
          <Dropdown
            className="full"
            value={form.role}
            options={[
              { v: 'member', label: t.member },
              { v: 'admin', label: t.admin },
            ]}
            onChange={(v) => set({ role: v })}
            label={t.role}
          />
        </div>
      </div>
      <div className="field">
        <span className="label">{t.color}</span>
        <div className="colors">
          {COLORS.map((c) => (
            <button key={c} type="button" style={{ background: c }} aria-pressed={form.color === c} aria-label={c} onClick={() => set({ color: c })} />
          ))}
        </div>
      </div>
      <div style={{ display: 'flex', gap: 8 }}>
        <button className="pillbtn accent sm" type="submit">
          <Plus className="icon" weight="bold" />
          {t.add}
        </button>
        <button className="pillbtn line sm" type="button" onClick={onDone}>
          {t.cancel}
        </button>
      </div>
    </form>
  )
}

function MyAccount() {
  const s = useStore()
  const { t } = s
  const [cur, setCur] = useState('')
  const [next, setNext] = useState('')
  const [err, setErr] = useState('')
  const [photoBusy, setPhotoBusy] = useState(false)
  const [photoErr, setPhotoErr] = useState('')
  const photoRef = useRef<HTMLInputElement>(null)

  const uploadPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setPhotoErr('')
    if (file.type && !PHOTO_TYPES.has(file.type)) {
      setPhotoErr(t.errors.invalid_file_type)
      return
    }
    if (file.size > MAX_PHOTO_BYTES) {
      setPhotoErr(t.errors.file_too_large)
      return
    }
    setPhotoBusy(true)
    try {
      const fd = new FormData()
      fd.append('file', file)
      const r = await api<{ photoUrl: string }>(`/users/${s.me.id}/photo`, { method: 'PUT', body: fd })
      s.setPersonPhoto(s.me.id, r.photoUrl)
      s.toast(t.tPhotoSaved)
    } catch (x) {
      setPhotoErr(t.errors[errCode(x)])
    } finally {
      setPhotoBusy(false)
    }
  }

  const removePhoto = async () => {
    setPhotoErr('')
    setPhotoBusy(true)
    try {
      await api(`/users/${s.me.id}/photo`, { method: 'DELETE' })
      s.setPersonPhoto(s.me.id, null)
      s.toast(t.tPhotoRemoved)
    } catch (x) {
      setPhotoErr(t.errors[errCode(x)])
    } finally {
      setPhotoBusy(false)
    }
  }

  return (
    <form
      className="panel a"
      style={{ maxWidth: 820 }}
      onSubmit={async (e) => {
        e.preventDefault()
        setErr('')
        try {
          await api<{ me: Me }>('/me', { method: 'PATCH', body: { currentPassword: cur, newPassword: next } })
          setCur('')
          setNext('')
          s.toast(t.tSaved)
        } catch (x) {
          setErr(t.errors[errCode(x)])
        }
      }}
    >
      <div className="panel-h">
        <h2>{t.myAccount}</h2>
      </div>
      <div className="field">
        <span className="label">{t.photo}</span>
        <div className="my-photo">
          <Avatar id={s.me.id} ring="var(--card-2)" />
          <input ref={photoRef} type="file" accept="image/jpeg,image/png,image/webp,image/gif" hidden onChange={uploadPhoto} />
          <div className="my-photo-btns">
            <button type="button" className="pillbtn sm line" disabled={photoBusy} onClick={() => photoRef.current?.click()}>
              <Camera className="icon" />
              {photoBusy ? t.uploading : s.me.photoUrl ? t.changePhoto : t.uploadPhoto}
            </button>
            {s.me.photoUrl && (
              <button type="button" className="pillbtn sm line" disabled={photoBusy} onClick={removePhoto}>
                <Trash className="icon" />
                {t.removePhoto}
              </button>
            )}
          </div>
        </div>
        {photoErr && <span className="err">{photoErr}</span>}
      </div>
      {err && <div className="field bad"><span className="err">{err}</span></div>}
      <div className="g2">
        <div className="field">
          <label htmlFor="cur-pw">{t.curPw}</label>
          <input id="cur-pw" type="password" dir="ltr" value={cur} onChange={(e) => setCur(e.target.value)} autoComplete="current-password" />
        </div>
        <div className="field">
          <label htmlFor="new-pw">{t.newPw}</label>
          <input id="new-pw" type="password" dir="ltr" value={next} onChange={(e) => setNext(e.target.value)} autoComplete="new-password" />
        </div>
      </div>
      <div>
        <button className="pillbtn dark sm" type="submit" disabled={!cur || !next}>
          {t.changePw}
        </button>
      </div>
    </form>
  )
}

function NotificationsPanel() {
  const s = useStore()
  const { t } = s
  const [subbed, setSubbed] = useState(false)
  const [busy, setBusy] = useState(false)
  const [canInstall, setCanInstall] = useState(canPromptInstall)
  const supported = pushSupported()
  const standalone = isStandalone()
  const iosNeedsInstall = isIosSafari() && !standalone

  useEffect(() => {
    getPushSubscription()
      .then((sub) => setSubbed(!!sub))
      .catch(() => {})
    return onInstallChange(() => setCanInstall(canPromptInstall()))
  }, [])

  const togglePush = async () => {
    setBusy(true)
    try {
      if (subbed) {
        await disablePush()
        setSubbed(false)
        s.toast(t.notifOff)
      } else {
        const res = await enablePush()
        if (res === 'ok') {
          setSubbed(true)
          s.toast(t.notifOn)
        } else if (res === 'denied') {
          s.toast(t.notifDenied)
        } else {
          s.toast(t.notifUnsupported)
        }
      }
    } catch (e) {
      s.toast(t.errors[errCode(e)])
    } finally {
      setBusy(false)
    }
  }

  const testPush = async () => {
    setBusy(true)
    try {
      await sendTestPush()
      s.toast(t.notifTestSent)
    } catch (e) {
      s.toast(t.errors[errCode(e)])
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="panel a" style={{ maxWidth: 820 }}>
      <div className="panel-h">
        <h2>{t.notifications}</h2>
      </div>
      <p style={{ margin: 0, color: 'var(--fg-2)', fontSize: 14.5 }}>{t.notifDesc}</p>
      {iosNeedsInstall && (
        <div className="note" style={{ color: 'var(--fg-2)' }}>
          <span>{t.notifIosHint}</span>
        </div>
      )}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        {supported && (
          <button type="button" className={`pillbtn sm ${subbed ? 'line' : 'accent'}`} disabled={busy} onClick={togglePush}>
            {subbed ? <BellSlash className="icon" /> : <Bell className="icon" weight="fill" />}
            {subbed ? t.disableNotif : t.enableNotif}
          </button>
        )}
        {supported && subbed && (
          <button type="button" className="pillbtn sm line" disabled={busy} onClick={testPush}>
            <PaperPlaneTilt className="icon" />
            {t.testNotif}
          </button>
        )}
        {canInstall && !standalone && (
          <button
            type="button"
            className="pillbtn sm dark"
            onClick={() => {
              promptInstall().catch(() => {})
            }}
          >
            <DownloadSimple className="icon" weight="bold" />
            {t.installApp}
          </button>
        )}
      </div>
    </section>
  )
}

function RowPhotoButton({ personId }: { personId: string }) {
  const s = useStore()
  const { t } = s
  const ref = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)

  const onFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    if (file.type && !PHOTO_TYPES.has(file.type)) {
      s.toast(t.errors.invalid_file_type)
      return
    }
    if (file.size > MAX_PHOTO_BYTES) {
      s.toast(t.errors.file_too_large)
      return
    }
    setBusy(true)
    try {
      const fd = new FormData()
      fd.append('file', file)
      const r = await api<{ photoUrl: string }>(`/users/${personId}/photo`, { method: 'PUT', body: fd })
      s.setPersonPhoto(personId, r.photoUrl)
      s.toast(t.tPhotoSaved)
    } catch (x) {
      s.toast(t.errors[errCode(x)])
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <input ref={ref} type="file" accept="image/jpeg,image/png,image/webp,image/gif" hidden onChange={onFile} />
      <button type="button" className="pillbtn sm line" disabled={busy} onClick={() => ref.current?.click()} title={t.changePhoto}>
        <Camera className="icon" />
        <span className="photo-btn-lab">{busy ? t.uploading : t.changePhoto}</span>
      </button>
    </>
  )
}

export default function Team() {
  const s = useStore()
  const { t, today, setBoot } = s
  const [adding, setAdding] = useState(false)
  const [now, setNow] = useState(() => Date.now())
  const admin = s.me.role === 'admin'

  useEffect(() => {
    if (!admin) return
    let active = true
    api<Bootstrap>('/bootstrap')
      .then((b) => {
        if (active) setBoot((prev) => ({ ...prev, people: b.people }))
      })
      .catch(() => {})
    const id = setInterval(() => setNow(Date.now()), 60_000)
    return () => {
      active = false
      clearInterval(id)
    }
  }, [admin, setBoot])

  const change = async (p: Person, body: Partial<Pick<Person, 'role' | 'active'>>) => {
    try {
      const r = await api<{ person: Person }>(`/people/${p.id}`, { method: 'PATCH', body })
      s.setBoot((b) => ({ ...b, people: b.people.map((x) => (x.id === p.id ? r.person : x)) }))
    } catch (e) {
      s.toast(t.errors[errCode(e)])
    }
  }

  return (
    <div className="enter" style={{ display: 'contents' }}>
      <div className="head a" style={{ '--i': 0 } as React.CSSProperties}>
        <MenuButton />
        <h1>{t.team}</h1>
        <div className="grow" />
        {admin && !adding && (
          <button className="pillbtn accent" onClick={() => setAdding(true)}>
            <Plus className="icon" weight="bold" />
            {t.addPerson}
          </button>
        )}
      </div>
      {adding && <AddPerson onDone={() => setAdding(false)} />}
      <section className="panel a" style={{ '--i': 1, maxWidth: 820 } as React.CSSProperties}>
        <div className="people">
          {s.people.map((p) => {
            const open = s.tasks.filter((x) => x.status !== 'done' && x.assigneeIds.includes(p.id))
            const late = open.filter((x) => dueState(x.due, false, today).kind === 'late').length
            const self = p.id === s.me.id
            return (
              <div key={p.id} className={`prow2 ${p.active ? '' : 'off'}`}>
                <Avatar id={p.id} ring="var(--card-2)" />
                <span style={{ minWidth: 0 }}>
                  <b>
                    {p.name}
                    {self && <span style={{ color: 'var(--muted)', fontWeight: 400 }}> · {t.you}</span>}
                  </b>
                  <small dir="ltr" style={{ textAlign: 'start' }}>
                    {p.email}
                  </small>
                  <small className="tnum">
                    {t.openTasks(open.length)}
                    {late > 0 && <span style={{ color: 'var(--late)' }}> · {t.lateTasks(late)}</span>}
                  </small>
                  {admin && p.lastSeenAt !== undefined && (
                    <small
                      className={`tnum seen ${isRecentlySeen(p.lastSeenAt, now) ? 'on' : ''}`}
                      title={p.lastSeenAt ? fmtDateTime(s.lang, p.lastSeenAt) : undefined}
                    >
                      {isRecentlySeen(p.lastSeenAt, now) && <span className="seen-dot" aria-hidden="true" />}
                      {fmtLastSeen(s.lang, t, p.lastSeenAt, now)}
                    </small>
                  )}
                </span>
                <span className="prow2-act">
                  <span className="role">
                    {admin && !self ? (
                      <Dropdown
                        value={p.role}
                        options={[
                          { v: 'member', label: t.member },
                          { v: 'admin', label: t.admin },
                        ]}
                        onChange={(v) => change(p, { role: v })}
                        label={t.role}
                      />
                    ) : (
                      <span className="stchip">{p.role === 'admin' ? t.admin : t.member}</span>
                    )}
                  </span>
                  {(admin || self) && <RowPhotoButton personId={p.id} />}
                  {admin && !self ? (
                    <button className="pillbtn sm line" onClick={() => change(p, { active: !p.active })}>
                      {p.active ? t.turnOff : t.turnOn}
                    </button>
                  ) : (
                    <span className="stchip">{p.active ? t.active : t.off}</span>
                  )}
                </span>
              </div>
            )
          })}
        </div>
      </section>
      <MyAccount />
      <NotificationsPanel />
    </div>
  )
}
