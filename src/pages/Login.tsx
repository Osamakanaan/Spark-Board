import { useEffect, useState } from 'react'
import type { Lang, Me } from '../../shared/types'
import { Spark } from '../components/ui'
import { DICTS } from '../i18n'
import { api, errCode } from '../lib/api'

const savedLang = (): Lang => {
  try {
    return localStorage.getItem('sb-lang') === 'en' ? 'en' : 'ar'
  } catch {
    return 'ar'
  }
}

export default function Login({ onIn }: { onIn: () => void }) {
  const [lang, setLang] = useState<Lang>(savedLang)
  const t = DICTS[lang]
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    document.documentElement.lang = lang
    document.documentElement.dir = t.dir
    try {
      localStorage.setItem('sb-lang', lang)
    } catch {}
  }, [lang, t.dir])

  return (
    <div className="login">
      <div className="login-art">
        <Spark />
        <b>{t.brand}</b>
        <span>{t.signInSub}</span>
      </div>
      <form
        onSubmit={async (e) => {
          e.preventDefault()
          setErr('')
          setBusy(true)
          try {
            await api<{ me: Me }>('/auth/login', { body: { email, password } })
            onIn()
          } catch (x) {
            setErr(t.errors[errCode(x)])
            setBusy(false)
          }
        }}
      >
        <h1>{t.signIn}</h1>
        <div className="field">
          <label htmlFor="l-email">{t.email}</label>
          <input id="l-email" type="email" dir="ltr" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required autoFocus />
        </div>
        <div className={`field ${err ? 'bad' : ''}`}>
          <label htmlFor="l-pw">{t.password}</label>
          <input id="l-pw" type="password" dir="ltr" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
          {err && (
            <span className="err" role="alert">
              {err}
            </span>
          )}
        </div>
        <button className="btn primary lg" type="submit" disabled={busy}>
          {t.signIn}
        </button>
        <button type="button" className="btn quiet" lang={lang === 'ar' ? 'en' : 'ar'} onClick={() => setLang(lang === 'ar' ? 'en' : 'ar')}>
          {lang === 'ar' ? 'English' : 'عربي'}
        </button>
      </form>
    </div>
  )
}
