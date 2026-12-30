import { useEffect, useState, type CSSProperties } from 'react'
import { addDays, fromDay, toDay } from '../../shared/dates'
import type { Lang, Me } from '../../shared/types'
import { Spark } from '../components/ui'
import { DICTS } from '../i18n'
import { api, errCode } from '../lib/api'
import { fmtWeekday } from '../lib/format'
import { useIsPhone } from '../lib/hooks'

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
  const phone = useIsPhone()
  const today = toDay(new Date())

  useEffect(() => {
    document.documentElement.lang = lang
    document.documentElement.dir = t.dir
    try {
      localStorage.setItem('sb-lang', lang)
    } catch {}
  }, [lang, t.dir])

  return (
    <div className="login">
      <div className="login-in">
        <div className="login-side">
          <div className="brand">
            <Spark />
            <span>{t.brand}</span>
          </div>
          <div className="login-days" aria-hidden="true">
            {Array.from({ length: 7 }, (_, k) => addDays(today, k)).map((d, k) => (
              <span key={d} style={{ '--i': k } as CSSProperties}>
                <b className="tnum">{fromDay(d).getDate()}</b>
                {!phone && <small>{lang === 'ar' ? fmtWeekday(lang, d) : t.wdS[fromDay(d).getDay()]}</small>}
              </span>
            ))}
          </div>
          <p>{t.signInLine}</p>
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
          <div>
            <h1>{t.signIn}</h1>
            <p className="sub">{t.signInSub}</p>
          </div>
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
          <button className="pillbtn accent wide" type="submit" disabled={busy}>
            {t.signIn}
          </button>
          <button type="button" className="login-lang" lang={lang === 'ar' ? 'en' : 'ar'} onClick={() => setLang(lang === 'ar' ? 'en' : 'ar')}>
            {lang === 'ar' ? 'English' : 'عربي'}
          </button>
        </form>
      </div>
    </div>
  )
}
