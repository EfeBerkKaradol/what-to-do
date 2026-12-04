import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { useSyncStatus, type TrendingState } from '../App'
import {
  cancelInvite,
  invite,
  leaveCouple,
  rename,
  respond,
  signOut,
  useAccount,
  type Invite,
  type Me,
} from '../lib/account'
import { TasteQuiz } from '../components/TasteQuiz'
import { stamp } from '../lib/format'
import { answered, QUESTIONS } from '../lib/taste'
import { updateSettings, useStore } from '../lib/store'
import { syncNow } from '../lib/sync'
import { syncLine } from './AddedScreen'

export function SettingsScreen({ trending }: { trending: TrendingState }) {
  const { settings } = useStore()
  const account = useAccount()
  const status = useSyncStatus()
  const me = account.status === 'signedIn' ? account.me : null

  return (
    <div className="page page--narrow">
      <header className="title">
        <div>
          <h1>Ayarlar</h1>
          <p className="title__sub">Değişiklikler anında kaydedilir.</p>
        </div>
      </header>

      {account.status === 'signedIn' && account.error && <p className="title__sub title__sub--bad">{account.error}</p>}

      {me && <CoupleSection me={me} />}
      {me && account.status === 'signedIn' && <AccountSection me={me} email={account.email} />}
      {me && <TasteSection me={me} />}

      <section className="panel form">
        <h2>Etkinlik şehri</h2>
        <label className="field">
          <span className="field__label">Konser, sahne ve diğer etkinlikler bu şehirden gelir</span>
          <span className="select">
            <select value={settings.region} onChange={(e) => updateSettings({ region: e.target.value })}>
              {trending.status === 'ready' ? (
                Object.entries(trending.data.regions).map(([id, name]) => <option key={id} value={id}>{name}</option>)
              ) : (
                <option value={settings.region}>{settings.region}</option>
              )}
            </select>
          </span>
        </label>
        {trending.status === 'ready' && (
          <p className="field__help">
            Kaynaklar: etkinlikler {trending.data.sources.events}, filmler {trending.data.sources.movies}, diziler {trending.data.sources.series}. Son güncelleme {stamp(trending.data.updatedAt)}.
          </p>
        )}
      </section>

      <section className="panel form">
        <h2>Liste</h2>
        <p className="form__lead">
          {me?.couple
            ? <>Bu listeyi yalnızca sen ve <b>{me.couple.partner.name || 'eşin'}</b> görürsünüz; biriniz bir şey eklediğinde diğerinde de belirir.</>
            : 'Şimdilik bu liste yalnızca senin. Eşleştiğinizde ikinizin listesi birleşir.'}
        </p>
        <div className="form__row">
          <button className="btn btn--primary" onClick={() => void syncNow()} disabled={status.state === 'syncing'}>
            Şimdi eşitle
          </button>
          <span className={`form__status${status.state === 'error' ? ' form__status--bad' : ''}`} role="status">{syncLine(status)}</span>
        </div>
      </section>
    </div>
  )
}

function CoupleSection({ me }: { me: Me }) {
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ text: string; bad?: boolean } | null>(null)
  const [confirming, setConfirming] = useState(false)

  const act = async (work: () => Promise<string | void>) => {
    setBusy(true)
    setMsg(null)
    try {
      const text = await work()
      if (text) setMsg({ text })
    } catch (err) {
      setMsg({ text: (err as Error).message, bad: true })
    } finally {
      setBusy(false)
    }
  }

  const sendInvite = (e: FormEvent) => {
    e.preventDefault()
    void act(async () => {
      const { emailed } = await invite(code)
      setCode('')
      return emailed ? 'Davet gönderildi; e-postayla da haber verdik.' : 'Davet gönderildi; giriş yaptığında karşısına çıkacak.'
    })
  }

  if (me.couple) {
    const partner = me.couple.partner
    return (
      <section className="panel form">
        <h2>Eşleşme</h2>
        <div className="couple">
          <span className="couple__names">{me.name || 'Sen'} <span aria-hidden>&</span><span className="sr-only">ve</span> {partner.name || 'eşin'}</span>
          <span className="couple__since">Eşleştiniz: {stamp(me.couple.since)} · eşinin kodu <span className="code">{partner.code}</span></span>
        </div>
        {confirming ? (
          <div className="form__row">
            <p className="field__help">Eşleşme biter; ortak listenin bir kopyası ikinizde de kalır, Yapılanlar'a eklenen fotoğraf ve videolar silinir.</p>
            <button className="btn btn--ghost btn--small" disabled={busy} onClick={() => void act(async () => { await leaveCouple(); setConfirming(false) })}>
              Evet, bitir
            </button>
            <button className="btn btn--text btn--small" onClick={() => setConfirming(false)}>Vazgeç</button>
          </div>
        ) : (
          <div className="form__row">
            <button className="btn btn--text btn--small couple__leave" onClick={() => setConfirming(true)}>Eşleşmeyi bitir</button>
          </div>
        )}
        {msg && <p className={`form__status${msg.bad ? ' form__status--bad' : ''}`} role="status">{msg.text}</p>}
      </section>
    )
  }

  return (
    <section className="panel form">
      <h2>Eşleş</h2>
      <p className="form__lead">
        Eşinin kodunu yaz ve davet et. Kabul ettiğinde listeleriniz birleşir ve bu site ikinize özel olur.
      </p>

      {me.incoming.length > 0 && (
        <ul className="invites" aria-label="Gelen davetler">
          {me.incoming.map((inv) => (
            <InviteRow key={inv.id} inv={inv} label="seni davet etti">
              <button className="btn btn--primary btn--small" disabled={busy} onClick={() => void act(() => respond(inv.id, true))}>Kabul et</button>
              <button className="btn btn--text btn--small" disabled={busy} onClick={() => void act(() => respond(inv.id, false))}>Reddet</button>
            </InviteRow>
          ))}
        </ul>
      )}

      <form className="invite" onSubmit={sendInvite}>
        <label className="field">
          <span className="field__label">Eşinin kodu</span>
          <input
            className="input input--code"
            value={code}
            maxLength={8}
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            placeholder="ABC234"
            onChange={(e) => setCode(e.target.value.toUpperCase())}
          />
        </label>
        <button className="btn btn--primary" type="submit" disabled={busy || code.replace(/\s/g, '').length < 6}>Davet et</button>
      </form>

      {me.outgoing.length > 0 && (
        <ul className="invites" aria-label="Gönderdiğin davetler">
          {me.outgoing.map((inv) => (
            <InviteRow key={inv.id} inv={inv} label="yanıt bekleniyor">
              <button className="btn btn--text btn--small" disabled={busy} onClick={() => void act(() => cancelInvite(inv.id))}>Geri al</button>
            </InviteRow>
          ))}
        </ul>
      )}

      {msg && <p className={`form__status${msg.bad ? ' form__status--bad' : ''}`} role="status">{msg.text}</p>}
    </section>
  )
}

function InviteRow({ inv, label, children }: { inv: Invite; label: string; children: ReactNode }) {
  return (
    <li className="invites__row">
      <span className="invites__who">
        <b>{inv.name || 'İsimsiz'}</b> <span className="code">{inv.code}</span>
        <span className="invites__what">{label} · {stamp(inv.at)}</span>
      </span>
      <span className="invites__acts">{children}</span>
    </li>
  )
}

function AccountSection({ me, email }: { me: Me; email: string }) {
  const [name, setName] = useState(me.name)
  const [copied, setCopied] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => setName(me.name), [me.name])

  const save = () => {
    if (name.trim() === me.name) return
    rename(name).catch((err) => setError((err as Error).message))
  }

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(me.code)
      setCopied(true)
      setTimeout(() => setCopied(false), 1600)
    } catch {
      /* the code is on screen to read out anyway */
    }
  }

  return (
    <section className="panel form">
      <h2>Hesabın</h2>
      <div className="field">
        <span className="field__label">Senin kodun</span>
        <div className="form__row">
          <span className="code code--big" aria-label={`Kodun: ${me.code.split('').join(' ')}`}>{me.code}</span>
          <button className="btn btn--ghost btn--small" onClick={() => void copy()}>{copied ? 'Kopyalandı' : 'Kopyala'}</button>
        </div>
        <p className="field__help">Eşin bu kodla seni davet edebilir.</p>
      </div>
      <label className="field">
        <span className="field__label">Adın</span>
        <input
          className="input"
          value={name}
          maxLength={40}
          autoComplete="given-name"
          onChange={(e) => setName(e.target.value)}
          onBlur={save}
          onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
        />
        <span className="field__help">Eklediğin fikirlerin yanında ve eşinin ekranında bu ad görünür.</span>
      </label>
      {error && <p className="form__status form__status--bad">{error}</p>}
      <div className="form__row">
        <span className="form__status">{email}</span>
        <button className="btn btn--ghost btn--small account__out" onClick={() => void signOut()}>Çıkış yap</button>
      </div>
    </section>
  )
}

function TasteSection({ me }: { me: Me }) {
  const [open, setOpen] = useState(false)
  const mine = answered(me.tastes)
  const partner = me.couple ? answered(me.couple.partner.tastes) : null
  return (
    <section className="panel form">
      <h2>Zevk testi</h2>
      <p className="field__help">
        {mine === 0 ? 'Henüz çözmedin. ' : `${QUESTIONS.length} sorunun ${mine} tanesini cevapladın. `}
        {me.couple && (partner ? "İkiniz de çözdünüz; desteler ortak zevkinize göre geliyor." : `${me.couple.partner.name} henüz çözmedi.`)}
      </p>
      <div>
        <button className="btn btn--ghost" onClick={() => setOpen(true)}>{mine === 0 ? 'Teste başla' : 'Cevaplarımı değiştir'}</button>
      </div>
      {open && <TasteQuiz initial={me.tastes} partnerName={me.couple?.partner.name} onClose={() => setOpen(false)} />}
    </section>
  )
}
