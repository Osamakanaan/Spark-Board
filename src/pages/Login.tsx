import { GlobeSimple, Moon } from '@phosphor-icons/react'
import { useEffect, useState } from 'react'
import type { Lang, Me } from '../../shared/types'
import { toggleTheme } from '../components/Shell'
import { Spark } from '../components/ui'
import { DICTS } from '../i18n'
import { api, errCode } from '../lib/api'

export default function Login({ onIn }: { onIn: (me: Me) => void }) {
  const [lang, setLang] = useState<Lang>(() => {
    try {
      return (localStorage.getItem('sb-lang') as Lang) || 'ar'
    } catch {
      return 'ar'
    }
  })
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
      <form
        className="box"
        onSubmit={async (e) => {
          e.preventDefault()
          setErr('')
          setBusy(true)
          try {
            const r = await api<{ me: Me }>('/auth/login', { body: { email, password } })
            onIn(r.me)
          } catch (x) {
            setErr(t.errors[errCode(x)])
            setBusy(false)
          }
        }}
      >
        <div className="brand">
          <Spark />
          <span>{t.brand}</span>
        </div>
        <h1>{t.signIn}</h1>
        <div className="sub">{t.signInSub}</div>
        {err && <div className="err-box">{err}</div>}
        <div className="field">
          <label htmlFor="l-email">{t.email}</label>
          <input id="l-email" type="email" dir="ltr" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required autoFocus />
        </div>
        <div className="field">
          <label htmlFor="l-pw">{t.password}</label>
          <input id="l-pw" type="password" dir="ltr" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        </div>
        <button className="pillbtn accent wide" type="submit" disabled={busy}>
          {t.signIn}
        </button>
        <div className="foot">
          <button type="button" className="pillbtn sm line" onClick={() => setLang(lang === 'ar' ? 'en' : 'ar')}>
            <GlobeSimple className="icon" />
            {t.langSwitch}
          </button>
          <button type="button" className="pillbtn sm line" onClick={toggleTheme} aria-label={t.theme}>
            <Moon className="icon" />
          </button>
        </div>
      </form>
    </div>
  )
}
