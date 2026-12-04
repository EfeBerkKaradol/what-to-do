import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { useSyncStatus, type TrendingState } from '../App'
import {
  cancelInvite,
  coupleTitle,
  invite,
  leaveCouple,
  rename,
  renameCouple,
  respond,
  saveTheme,
  setAvatar,
  setBirthday,
  setCouplePhoto,
  signOut,
  useAccount,
  type Invite,
  type Me,
} from '../lib/account'
import { Avatar } from '../components/Avatar'
import { TasteQuiz } from '../components/TasteQuiz'
import { birthdayLine, stamp } from '../lib/format'
import { useSignedUrl } from '../lib/media'
import { DEFAULT_GROUND, DEFAULT_ICON, GROUNDS, ICON_COLORS, colors, darkEnough, useTheme } from '../lib/theme'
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
      <AppearanceSection />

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
        <CouplePhoto me={me} />
        <CoupleName me={me} />
        <ul className="people">
          <li className="people__row">
            <Avatar path={me.avatar} name={me.name} size={40} />
            <span className="people__text">
              <b>{me.name || 'Sen'}</b>
              <span>{birthdayLine(me.birthday) || 'Doğum günü girilmedi'}</span>
            </span>
          </li>
          <li className="people__row">
            <Avatar path={partner.avatar} name={partner.name} size={40} />
            <span className="people__text">
              <b>{partner.name || 'Eşin'}</b>
              <span>{birthdayLine(partner.birthday) || 'Doğum günü girilmedi'}</span>
            </span>
          </li>
        </ul>
        <span className="couple__since">Eşleştiniz: {stamp(me.couple.since)} · eşinin kodu <span className="code">{partner.code}</span></span>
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
      <ProfilePhoto me={me} />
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
      <BirthdayField me={me} />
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

/** A button that opens the photo picker; the input itself stays hidden. */
function PickPhoto({ label, disabled, onPick }: { label: string; disabled?: boolean; onPick: (file: File) => void }) {
  const input = useRef<HTMLInputElement>(null)
  return (
    <>
      <button type="button" className="btn btn--ghost btn--small" disabled={disabled} onClick={() => input.current?.click()}>{label}</button>
      <input
        ref={input}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0]
          e.target.value = ''
          if (file) onPick(file)
        }}
      />
    </>
  )
}

function usePhotoAction() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const run = (work: () => Promise<void>) => {
    setBusy(true)
    setError('')
    work()
      .catch((err) => setError((err as Error).message))
      .finally(() => setBusy(false))
  }
  return { busy, error, run }
}

function ProfilePhoto({ me }: { me: Me }) {
  const { busy, error, run } = usePhotoAction()
  return (
    <div className="field">
      <span className="field__label">Profil fotoğrafın</span>
      <div className="form__row photo-row">
        <Avatar path={me.avatar} name={me.name} size={64} />
        <PickPhoto label={busy ? 'Yükleniyor…' : me.avatar ? 'Değiştir' : 'Fotoğraf seç'} disabled={busy} onPick={(f) => run(() => setAvatar(f))} />
        {me.avatar && <button className="btn btn--text btn--small" disabled={busy} onClick={() => run(() => setAvatar(null))}>Kaldır</button>}
      </div>
      <span className="field__help">Yalnızca sen ve eşin görürsünüz.</span>
      {error && <p className="form__status form__status--bad">{error}</p>}
    </div>
  )
}

function BirthdayField({ me }: { me: Me }) {
  const [value, setValue] = useState(me.birthday ?? '')
  const [error, setError] = useState('')
  useEffect(() => setValue(me.birthday ?? ''), [me.birthday])
  const save = () => {
    if ((value || null) === (me.birthday ?? null)) return
    setError('')
    setBirthday(value || null).catch((err) => setError((err as Error).message))
  }
  return (
    <label className="field">
      <span className="field__label">Doğum günün</span>
      <input
        className="input input--date"
        type="date"
        value={value}
        min="1900-01-01"
        max={new Date().toISOString().slice(0, 10)}
        onChange={(e) => setValue(e.target.value)}
        onBlur={save}
      />
      <span className="field__help">{birthdayLine(me.birthday) || 'Eşin doğum gününü Ayarlar\'da görür.'}</span>
      {error && <span className="form__status form__status--bad">{error}</span>}
    </label>
  )
}

function CouplePhoto({ me }: { me: Me }) {
  const { busy, error, run } = usePhotoAction()
  const url = useSignedUrl(me.couple?.photo)
  return (
    <div className="field">
      <div className={`couple-photo${url ? '' : ' couple-photo--empty'}`}>
        {url ? <img src={url} alt="İkinizin fotoğrafı" /> : <span>İkinize özel bir fotoğraf koyun</span>}
      </div>
      <div className="form__row">
        <PickPhoto label={busy ? 'Yükleniyor…' : me.couple?.photo ? 'Fotoğrafı değiştir' : 'Fotoğraf koy'} disabled={busy} onPick={(f) => run(() => setCouplePhoto(f))} />
        {me.couple?.photo && <button className="btn btn--text btn--small" disabled={busy} onClick={() => run(() => setCouplePhoto(null))}>Kaldır</button>}
      </div>
      {error && <p className="form__status form__status--bad">{error}</p>}
    </div>
  )
}

function CoupleName({ me }: { me: Me }) {
  const current = me.couple?.name ?? ''
  const [value, setValue] = useState(current)
  const [error, setError] = useState('')
  useEffect(() => setValue(current), [current])
  const save = () => {
    if (value.trim() === current) return
    setError('')
    renameCouple(value).catch((err) => setError((err as Error).message))
  }
  return (
    <label className="field">
      <span className="field__label">İlişkinizin adı</span>
      <input
        className="input"
        value={value}
        maxLength={40}
        placeholder={[me.name, me.couple?.partner.name].filter(Boolean).join(' & ')}
        onChange={(e) => setValue(e.target.value)}
        onBlur={save}
        onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
      />
      <span className="field__help">Ana ekranda "{coupleTitle(me)}" yazar. İkiniz de değiştirebilirsiniz.</span>
      {error && <span className="form__status form__status--bad">{error}</span>}
    </label>
  )
}

function AppearanceSection() {
  const theme = useTheme()
  const { ground, icon } = colors(theme)
  const [error, setError] = useState('')
  const save = (patch: { ground?: string; icon?: string }) => {
    setError('')
    saveTheme({ ...theme, ...patch }).catch((err) => setError((err as Error).message))
  }
  const customGround = !GROUNDS.some((g) => g.color === ground)
  const customIcon = !ICON_COLORS.some((c) => c.color === icon)
  return (
    <section className="panel form">
      <h2>Görünüm</h2>
      <div className="field">
        <span className="field__label" id="ground-label">Arka plan</span>
        <div className="swatches" role="radiogroup" aria-labelledby="ground-label">
          {GROUNDS.map((g) => (
            <button key={g.color} role="radio" aria-checked={g.color === ground} aria-label={g.label} title={g.label} className="swatch" style={{ background: g.color }} onClick={() => save({ ground: g.color })} />
          ))}
          <label className={`swatch swatch--custom${customGround ? ' swatch--on' : ''}`} title="Başka bir renk" style={customGround ? { background: ground } : undefined}>
            <span className="sr">Başka bir arka plan rengi</span>
            <input type="color" value={ground} onChange={(e) => save({ ground: darkEnough(e.target.value) })} />
          </label>
        </div>
        <span className="field__help">Yazılar okunaklı kalsın diye açık renkler koyu tonuna çekilir.</span>
      </div>
      <div className="field">
        <span className="field__label" id="icon-label">Piksel ikonların rengi</span>
        <div className="swatches" role="radiogroup" aria-labelledby="icon-label">
          {ICON_COLORS.map((c) => (
            <button key={c.color} role="radio" aria-checked={c.color === icon} aria-label={c.label} title={c.label} className="swatch" style={{ background: c.color }} onClick={() => save({ icon: c.color })} />
          ))}
          <label className={`swatch swatch--custom${customIcon ? ' swatch--on' : ''}`} title="Başka bir renk" style={customIcon ? { background: icon } : undefined}>
            <span className="sr">Başka bir ikon rengi</span>
            <input type="color" value={icon} onChange={(e) => save({ icon: e.target.value })} />
          </label>
        </div>
        <span className="field__help">Giriş ekranında ve ana ekranda kayan ikonlar bu renkte olur.</span>
      </div>
      {(ground !== DEFAULT_GROUND || icon !== DEFAULT_ICON) && (
        <div>
          <button className="btn btn--text btn--small" onClick={() => save({ ground: DEFAULT_GROUND, icon: DEFAULT_ICON })}>Varsayılana dön</button>
        </div>
      )}
      {error && <p className="form__status form__status--bad">{error}</p>}
    </section>
  )
}
