import { Camera, SignOut, Trash } from '@phosphor-icons/react'
import { useEffect, useState, type CSSProperties, type ReactNode } from 'react'
import { usePhoto } from '../components/Photo'
import { LangSeg, PageHead, ThemeSeg, useInstall } from '../components/Shell'
import { Avatar } from '../components/ui'
import { api, errCode } from '../lib/api'
import { disablePush, enablePush, getPushSubscription, isIosSafari, isStandalone, promptInstall, pushSupported, sendTestPush } from '../lib/pwa'
import { useStore } from '../store'

function Item({ label, note, children }: { label: string; note?: ReactNode; children: ReactNode }) {
  return (
    <div className="set">
      <span>
        <b>{label}</b>
        {note && <small>{note}</small>}
      </span>
      <div>{children}</div>
    </div>
  )
}

function Notifications() {
  const s = useStore()
  const { t } = s
  const [on, setOn] = useState(false)
  const [busy, setBusy] = useState(false)
  const supported = pushSupported()
  useEffect(() => {
    getPushSubscription()
      .then((sub) => setOn(!!sub))
      .catch(() => {})
  }, [])

  const run = async (fn: () => Promise<string>) => {
    setBusy(true)
    try {
      s.toast(await fn())
    } catch (e) {
      s.toast(t.errors[errCode(e)])
    } finally {
      setBusy(false)
    }
  }
  const toggle = () =>
    run(async () => {
      if (on) {
        await disablePush()
        setOn(false)
        return t.notifOff
      }
      const r = await enablePush()
      if (r !== 'ok') return r === 'denied' ? t.notifDenied : t.notifUnsupported
      setOn(true)
      return t.notifOn
    })
  const test = () =>
    run(async () => {
      await sendTestPush()
      return t.notifTestSent
    })

  const note = isIosSafari() && !isStandalone() ? t.notifIosHint : supported ? t.notifDesc : t.notifUnsupported
  return (
    <Item label={t.notifications} note={note}>
      {supported && on && (
        <button type="button" className="btn quiet sm" disabled={busy} onClick={test}>
          {t.testNotif}
        </button>
      )}
      {supported && (
        <button type="button" className="switch" role="switch" aria-checked={on} aria-label={t.notifications} disabled={busy} onClick={toggle}>
          <i />
        </button>
      )}
    </Item>
  )
}

function Password() {
  const s = useStore()
  const { t } = s
  const [open, setOpen] = useState(false)
  const [cur, setCur] = useState('')
  const [next, setNext] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  if (!open)
    return (
      <Item label={t.password}>
        <button type="button" className="btn soft sm" onClick={() => setOpen(true)}>
          {t.changePw}
        </button>
      </Item>
    )
  return (
    <form
      className="set-form"
      onSubmit={async (e) => {
        e.preventDefault()
        setErr('')
        setBusy(true)
        try {
          await api('/me', { method: 'PATCH', body: { currentPassword: cur, newPassword: next } })
          setCur('')
          setNext('')
          setOpen(false)
          s.toast(t.tSaved)
        } catch (x) {
          setErr(t.errors[errCode(x)])
        } finally {
          setBusy(false)
        }
      }}
    >
      <div className="g2">
        <div className="field">
          <label htmlFor="cur-pw">{t.curPw}</label>
          <input id="cur-pw" type="password" dir="ltr" autoFocus value={cur} onChange={(e) => setCur(e.target.value)} autoComplete="current-password" />
        </div>
        <div className={`field ${err ? 'bad' : ''}`}>
          <label htmlFor="new-pw">{t.newPw}</label>
          <input id="new-pw" type="password" dir="ltr" value={next} onChange={(e) => setNext(e.target.value)} autoComplete="new-password" />
          {err && <span className="err">{err}</span>}
        </div>
      </div>
      <div className="acts">
        <button className="btn dark sm" type="submit" disabled={busy || !cur || !next}>
          {t.changePw}
        </button>
        <button className="btn quiet sm" type="button" onClick={() => setOpen(false)}>
          {t.cancel}
        </button>
      </div>
    </form>
  )
}

export default function Account({ onSignOut }: { onSignOut: () => void }) {
  const s = useStore()
  const { t } = s
  const photo = usePhoto(s.me.id)
  const install = useInstall()
  return (
    <div className="enter narrow">
      <PageHead title={t.account} />
      <section className="idcard a" style={{ '--i': 1 } as CSSProperties}>
        {photo.input}
        <Avatar id={s.me.id} size={92} />
        <span>
          <b>{s.me.name}</b>
          <small>
            <bdi>{s.me.email}</bdi>
          </small>
          <small>{s.me.role === 'admin' ? t.admin : t.member}</small>
        </span>
        <div className="acts">
          <button type="button" className="btn sm" disabled={photo.busy} onClick={photo.pick}>
            <Camera className="icon" />
            {photo.busy ? t.uploading : s.me.photoUrl ? t.changePhoto : t.uploadPhoto}
          </button>
          {s.me.photoUrl && (
            <button type="button" className="ico" disabled={photo.busy} onClick={photo.remove} aria-label={t.removePhoto} title={t.removePhoto}>
              <Trash className="icon" />
            </button>
          )}
        </div>
      </section>
      <section className="box sets a" style={{ '--i': 2 } as CSSProperties}>
        <Item label={t.language}>
          <LangSeg />
        </Item>
        <Item label={t.theme}>
          <ThemeSeg />
        </Item>
        <Notifications />
        <Password />
        {install && (
          <Item label={t.installApp}>
            <button type="button" className="btn soft sm" onClick={() => promptInstall().catch(() => {})}>
              {t.installApp}
            </button>
          </Item>
        )}
      </section>
      <button type="button" className="btn line a" style={{ '--i': 3 } as CSSProperties} onClick={onSignOut}>
        <SignOut className="icon flip" />
        {t.signOut}
      </button>
    </div>
  )
}
