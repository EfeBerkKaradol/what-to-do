import { useState, type FormEvent } from 'react'
import { checkResetCode, sendReset, setNewPassword, signIn, signUp } from '../lib/account'
import { legacyName } from '../lib/store'

type Mode = 'signin' | 'signup' | 'forgot' | 'code' | 'recovery'

/**
 * The door. Sign in, or sign up if there is no account yet; either way the site opens
 * straight after. Sits on the same glass as the home navigator, over the pixel field.
 */
export function AuthScreen({ recovery = false }: { recovery?: boolean }) {
  const [mode, setMode] = useState<Mode>(recovery ? 'recovery' : 'signin')
  const [name, setName] = useState(legacyName)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const go = (next: Mode) => {
    setMode(next)
    setError('')
    setNotice('')
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    setNotice('')
    try {
      if (mode === 'signin') {
        await signIn(email, password)
      } else if (mode === 'signup') {
        if (!name.trim()) throw new Error('Adınızı yazın; eşiniz sizi bu adla görecek.')
        const inside = await signUp(name, email, password)
        if (!inside) setNotice('Hesabınız açıldı. E-postanıza gelen bağlantıya tıklayınca içeri girersiniz.')
      } else if (mode === 'forgot') {
        await sendReset(email)
        setCode('')
        go('code')
      } else if (mode === 'code') {
        await checkResetCode(email, code)
      } else {
        await setNewPassword(password)
      }
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const titles: Record<Mode, string> = {
    signin: 'Giriş yap',
    signup: 'Hesap aç',
    forgot: 'Şifreni yenile',
    code: 'Kodu yaz',
    recovery: 'Yeni şifre',
  }

  return (
    <main className="door">
      <form className="door__card" onSubmit={submit} noValidate>
        <header className="door__head">
          <h1>Etkinlik Fikrim</h1>
          <p>İkiniz için, bugün ne yapacağınıza birlikte karar verin.</p>
        </header>

        {(mode === 'signin' || mode === 'signup') && (
          <div className="seg door__seg" role="radiogroup" aria-label="Giriş ya da kayıt">
            <button type="button" role="radio" aria-checked={mode === 'signin'} className="seg__opt" onClick={() => go('signin')}>
              Giriş yap
            </button>
            <button type="button" role="radio" aria-checked={mode === 'signup'} className="seg__opt" onClick={() => go('signup')}>
              Kaydol
            </button>
          </div>
        )}
        {(mode === 'forgot' || mode === 'code' || mode === 'recovery') && <h2 className="door__title">{titles[mode]}</h2>}
        {mode === 'code' && <p className="door__msg">{email.trim()} adresine bir kod gönderdik. Gelmediyse istenmeyen postalara da bakın.</p>}

        {mode === 'signup' && (
          <label className="field">
            <span className="field__label">Adın</span>
            <input className="input" value={name} maxLength={40} autoComplete="given-name" placeholder="Eşin seni bu adla görür" onChange={(e) => setName(e.target.value)} />
          </label>
        )}
        {mode !== 'recovery' && mode !== 'code' && (
          <label className="field">
            <span className="field__label">E-posta</span>
            <input className="input" type="email" inputMode="email" value={email} autoComplete="email" autoCapitalize="off" spellCheck={false} onChange={(e) => setEmail(e.target.value)} required />
          </label>
        )}
        {mode === 'code' && (
          <label className="field">
            <span className="field__label">E-postadaki kod</span>
            <input className="input" value={code} inputMode="numeric" autoComplete="one-time-code" maxLength={12} autoFocus onChange={(e) => setCode(e.target.value)} required />
          </label>
        )}
        {mode !== 'forgot' && mode !== 'code' && (
          <label className="field">
            <span className="field__label">{mode === 'recovery' ? 'Yeni şifre' : 'Şifre'}</span>
            <input
              className="input"
              type="password"
              value={password}
              minLength={6}
              autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
              placeholder={mode === 'signin' ? undefined : 'En az 6 karakter'}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </label>
        )}

        {error && <p className="door__msg door__msg--bad" role="alert">{error}</p>}
        {notice && <p className="door__msg" role="status">{notice}</p>}

        <button className="btn btn--primary btn--big door__go" type="submit" disabled={busy || (mode === 'code' && !/\d{6}/.test(code.replace(/\D/g, '')))}>
          {busy ? 'Bekleyin' : mode === 'signin' ? 'Giriş yap' : mode === 'signup' ? 'Kaydol ve gir' : mode === 'forgot' ? 'Kod gönder' : mode === 'code' ? 'Devam et' : 'Şifreyi kaydet'}
        </button>

        <div className="door__foot">
          {mode === 'signin' && (
            <>
              <button type="button" className="btn btn--text btn--small" onClick={() => go('signup')}>Hesabın yok mu? Kaydol</button>
              <button type="button" className="btn btn--text btn--small" onClick={() => go('forgot')}>Şifremi unuttum</button>
            </>
          )}
          {mode === 'signup' && (
            <button type="button" className="btn btn--text btn--small" onClick={() => go('signin')}>Hesabın var mı? Giriş yap</button>
          )}
          {mode === 'code' && (
            <button type="button" className="btn btn--text btn--small" onClick={() => go('forgot')}>Yeni kod iste</button>
          )}
          {(mode === 'forgot' || mode === 'code') && (
            <button type="button" className="btn btn--text btn--small" onClick={() => go('signin')}>Girişe dön</button>
          )}
        </div>
      </form>
    </main>
  )
}

/** Shown when the build has no database address; says exactly what is missing. */
export function SetupNotice() {
  return (
    <main className="door">
      <div className="door__card">
        <header className="door__head">
          <h1>Etkinlik Fikrim</h1>
          <p>Giriş için veritabanı bağlantısı ayarlanmamış.</p>
        </header>
        <p className="door__msg">
          <code>VITE_SUPABASE_URL</code> ve <code>VITE_SUPABASE_ANON_KEY</code> değerlerini <code>.env.local</code> dosyasına (ya da GitHub'da depo değişkenlerine) ekleyip yeniden derleyin. Ayrıntılar README'de.
        </p>
      </div>
    </main>
  )
}
