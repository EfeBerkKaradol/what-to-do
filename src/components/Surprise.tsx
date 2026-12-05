import { useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { useAccount } from '../lib/account'
import { stamp } from '../lib/format'
import { askSurprise, useTodaySurprise, type Idea, type IdeaSet } from '../lib/ideas'
import { addItem, liveItems, saveTrending, useStore } from '../lib/store'
import { rank } from '../lib/taste'
import { findEntry } from '../lib/trending'
import { KIND_LABEL, type Trending } from '../lib/types'
import { useTaste } from '../lib/useTaste'
import { detailHref } from './Dock'
import { IconClose } from './Icons'

// Opened from the home screen and from "Size özel"; one overlay for the whole site.
let open = false
const listeners = new Set<() => void>()
const setOpen = (next: boolean) => {
  open = next
  for (const l of listeners) l()
}
export const openSurprise = () => setOpen(true)
const useOpen = () =>
  useSyncExternalStore(
    (cb) => {
      listeners.add(cb)
      return () => listeners.delete(cb)
    },
    () => open,
  )

/**
 * "Şaşırt beni": once a day the couple (or a single person) gets one unusual idea from the
 * AI, picked around their tastes. Both see the same one; tomorrow brings a new one.
 */
export function Surprise({ trending, region }: { trending: Trending | null; region: string }) {
  const isOpen = useOpen()
  if (!isOpen) return null
  return <SurpriseView trending={trending} region={region} onClose={() => setOpen(false)} />
}

function SurpriseView({ trending, region, onClose }: { trending: Trending | null; region: string; onClose: () => void }) {
  const account = useAccount()
  const me = account.status === 'signedIn' ? account.me : null
  const [state, setToday] = useTodaySurprise(me?.listId ?? null)
  const { profile, index } = useTaste(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = prev
      window.removeEventListener('keydown', onKey)
    }
  }, [onClose])

  // Real upcoming events in the city, best suited first; the AI may pick one if it is a surprise.
  const events = useMemo(() => {
    const now = Date.now() - 3600000
    const list = (trending?.events[region] ?? []).filter((e) => !e.when || new Date(e.when).getTime() > now)
    return rank(list, profile, index)
  }, [trending, region, profile, index])

  const reveal = async () => {
    setBusy(true)
    setError('')
    try {
      const set = await askSurprise({ region, city: trending?.regions[region] ?? '', events })
      setToday(set)
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const today = state.status === 'ready' ? state.today : null
  const names = new Map([[me?.id ?? '', me?.name ?? ''], [me?.couple?.partner.id ?? '', me?.couple?.partner.name ?? '']])

  return (
    <div className="session surprise" role="dialog" aria-modal="true" aria-label="Şaşırt beni">
      <header className="session__head">
        <button className="icon-btn" aria-label="Kapat" onClick={onClose}><IconClose /></button>
        <div className="session__title">
          <h1>Şaşırt beni</h1>
          <p>Günde bir sürpriz</p>
        </div>
        <span className="icon-btn icon-btn--spacer" />
      </header>
      <div className="track" aria-hidden><span style={{ transform: `scaleX(${today ? 1 : 0})` }} /></div>

      <div className="session__body session__body--center surprise__body">
        {state.status === 'loading' && <p className="hint" aria-live="polite">Bugünün sürprizine bakılıyor…</p>}
        {state.status === 'error' && (
          <p className="empty empty--plain">Şu an bakılamadı. Bağlantınızı kontrol edip yeniden açın.</p>
        )}

        {state.status === 'ready' && !today && (
          <>
            <div className={`surprise__box${busy ? ' surprise__box--busy' : ''}`} aria-hidden>
              <span>?</span>
            </div>
            <div className="ready__text">
              <h2 className="ready__title surprise__title">{busy ? 'Düşünüyor…' : 'Hazır mısınız?'}</h2>
              <p className="ready__sub">
                {busy
                  ? 'Zevklerinize göre akla ilk gelmeyecek bir şey aranıyor.'
                  : `Yapay zekâ ${me?.couple ? 'ikinizin' : 'senin'} zevkine göre sıra dışı tek bir etkinlik seçer. Günde bir hak var${me?.couple ? '; açılan sürprizi ikiniz de görürsünüz' : ''}.`}
              </p>
            </div>
            {error && <p className="quiz__error" role="alert">{error}</p>}
            <div className="stack">
              <button className="btn btn--primary btn--big" disabled={busy} onClick={() => void reveal()}>
                {busy ? 'Hazırlanıyor…' : 'Sürprizi aç'}
              </button>
              <button className="btn btn--text" onClick={onClose}>Şimdi değil</button>
            </div>
          </>
        )}

        {today && <Revealed set={today} names={names} trending={trending} onClose={onClose} />}
      </div>
    </div>
  )
}

function Revealed({ set, names, trending, onClose }: { set: IdeaSet; names: Map<string, string>; trending: Trending | null; onClose: () => void }) {
  const idea: Idea | undefined = set.ideas[0]
  const { doc } = useStore()
  const entry = idea?.ref ? findEntry(idea.ref, trending, null) : undefined
  if (!idea) return <p className="empty empty--plain">Bugünün sürprizi okunamadı.</p>
  const inList = liveItems(doc).some((i) =>
    entry ? i.ref === entry.id : i.title.toLocaleLowerCase('tr') === idea.title.toLocaleLowerCase('tr'),
  )
  const add = () => {
    if (entry) saveTrending(entry)
    else addItem({ kind: idea.kind === 'event' ? 'activity' : idea.kind, title: idea.title, note: idea.note, meta: idea.meta })
  }
  const who = (set.created_by && names.get(set.created_by)) || ''
  return (
    <>
      <article className="surprise__card">
        <div className="idea__top">
          <span className="pill">{KIND_LABEL[idea.kind] ?? 'Fikir'}</span>
          {idea.meta && <span className="idea__meta">{idea.meta}</span>}
        </div>
        <h2 className="surprise__idea">{entry ? <a className="link" href={detailHref(entry.id)} onClick={onClose}>{idea.title}</a> : idea.title}</h2>
        {idea.note && <p className="idea__note">{idea.note}</p>}
        {idea.about && <p className="surprise__about">{idea.about}</p>}
      </article>
      <div className="stack">
        <button className="btn btn--primary btn--big" disabled={inList} onClick={add}>{inList ? 'Listede' : 'Listeye ekle'}</button>
        <button className="btn btn--text" onClick={onClose}>Kapat</button>
      </div>
      <p className="foot surprise__foot">
        {stamp(set.created_at)}{who ? ` · ${who} açtı` : ''} · Yarın yeni bir sürpriz. Yapay zekâyla (Claude) üretildi; gitmeden önce kontrol edin.
      </p>
    </>
  )
}
