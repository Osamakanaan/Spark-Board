import { Camera, SignOut, Trash } from '@phosphor-icons/react'
import { useEffect, useState, type CSSProperties, type ReactNode } from 'react'
import { usePhoto } from '../components/Photo'
import { LangSeg, PageHead, useInstall } from '../components/Shell'
import { Looks, ThemeSeg } from '../components/Themes'
import { Avatar } from '../components/ui'
import { api, errCode } from '../lib/api'
import { disablePush, enablePush, getPushSubscription, isIosSafari, isStandalone, promptInstall, pushSupported, sendTestPush } from '../lib/pwa'
import { useStore } from '../store'

function Item({ label, note, children }: { label: string; note?: ReactNode; children: ReactNode }) {
  return (
    <div className="setting">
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
        <button type="button" className="pillbtn soft sm" disabled={busy} onClick={test}>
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
        <button type="button" className="pillbtn soft sm" onClick={() => setOpen(true)}>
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
        <button className="pillbtn dark sm" type="submit" disabled={busy || !cur || !next}>
          {t.changePw}
        </button>
        <button className="pillbtn soft sm" type="button" onClick={() => setOpen(false)}>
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
    <div className="enter">
      <PageHead title={t.account} />
      <div className="acct">
      <section className="idcard a" style={{ '--i': 1 } as CSSProperties}>
        {photo.input}
        <Avatar id={s.me.id} size={104} />
        <div className="id-n">
          <h2>{s.me.name}</h2>
          <bdi>{s.me.email}</bdi>
          <span className="tag">{s.me.role === 'admin' ? t.admin : t.member}</span>
        </div>
        <div className="acts">
          <button type="button" className="pillbtn sm" disabled={photo.busy} onClick={photo.pick}>
            <Camera className="icon" />
            {photo.busy ? t.uploading : s.me.photoUrl ? t.changePhoto : t.uploadPhoto}
          </button>
          {s.me.photoUrl && (
            <button type="button" className="ibtn" disabled={photo.busy} onClick={photo.remove} aria-label={t.removePhoto} title={t.removePhoto}>
              <Trash className="icon" />
            </button>
          )}
        </div>
      </section>
      <div className="acct-r">
      <section className="panel a" style={{ '--i': 2 } as CSSProperties}>
        <div className="panel-h wrap">
          <h2>{t.theme}</h2>
          <span className="grow" />
          <ThemeSeg className="track" />
        </div>
        <Looks />
      </section>
      <section className="panel sets a" style={{ '--i': 3 } as CSSProperties}>
        <Item label={t.language}>
          <LangSeg className="track" />
        </Item>
        <Notifications />
        <Password />
        {install && (
          <Item label={t.installApp}>
            <button type="button" className="pillbtn soft sm" onClick={() => promptInstall().catch(() => {})}>
              {t.installApp}
            </button>
          </Item>
        )}
      </section>
      <button type="button" className="pillbtn a" style={{ '--i': 4 } as CSSProperties} onClick={onSignOut}>
        <SignOut className="icon flip" />
        {t.signOut}
      </button>
      </div>
      </div>
    </div>
  )
}
