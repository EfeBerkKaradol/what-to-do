import { useMemo, useState, type FormEvent, type ReactNode } from 'react'
import type { TrendingState } from '../App'
import { detailHref } from '../components/Dock'
import { openSurprise } from '../components/Surprise'
import { TasteQuiz } from '../components/TasteQuiz'
import { useAccount } from '../lib/account'
import { stamp } from '../lib/format'
import { askIdeas, DAILY_IDEAS, useIdeas, usedToday, type Idea, type IdeaSet } from '../lib/ideas'
import { addItem, liveItems, saveTrending, useStore } from '../lib/store'
import { rank, score, sharedLikes, tagsOf, type Profile, type TagIndex } from '../lib/taste'
import { activityPicks, findEntry } from '../lib/trending'
import { KIND_LABEL, type Catalog, type Trending, type TrendEntry } from '../lib/types'
import { useTaste } from '../lib/useTaste'

/**
 * "Size özel": the taste test, what the two have in common, ideas from the AI and the
 * catalogue entries that suit them best.
 */
export function ForYou({
  trending,
  catalog,
  region,
  renderCard,
}: {
  trending: TrendingState
  catalog: Catalog | null
  region: string
  renderCard: (entry: TrendEntry) => ReactNode
}) {
  const account = useAccount()
  const me = account.status === 'signedIn' ? account.me : null
  const { mine, partner, partnerName, profile, index } = useTaste(catalog)
  const [quiz, setQuiz] = useState(false)
  const t = trending.status === 'ready' ? trending.data : null

  const upcoming = useMemo(() => {
    const now = Date.now() - 3600000
    const events = [...(t?.events[region] ?? []), ...(catalog?.events[region] ?? []).flatMap((g) => g.items)]
    const seen = new Set<string>()
    const fresh = events.filter((e) => (!e.when || new Date(e.when).getTime() > now) && !seen.has(e.id) && (seen.add(e.id), true))
    return rank(fresh, profile, index)
  }, [t, catalog, region, profile, index])

  const best = useMemo(() => (profile ? suiting(t, catalog, region, profile, index) : []), [t, catalog, region, profile, index])
  const pair = Boolean(me?.couple)

  return (
    <div className="foryou">
      {!mine ? (
        <section className="panel foryou__start">
          <h2>Zevk testini çöz</h2>
          <p>
            10 kısa soru, bir dakika. {pair ? "Eşin de çözünce ortak zevkleriniz çıkar;" : 'Cevaplarına göre'} desteler ve öneriler size göre gelir.
          </p>
          <button className="btn btn--primary" onClick={() => setQuiz(true)}>Teste başla</button>
        </section>
      ) : (
        <section className="panel foryou__shared">
          <div className="block__head">
            <h2>{pair && partner ? 'Ortak noktalarınız' : 'Sevdiklerin'}</h2>
            <button className="link" onClick={() => setQuiz(true)}>Cevaplarımı değiştir</button>
          </div>
          {pair && !partner && (
            <p className="hint">{partnerName} henüz testi çözmedi. O da çözünce öneriler ikinizin ortak zevkine göre olur.</p>
          )}
          {profile && <SharedChips profile={profile} />}
        </section>
      )}

      <button className="panel surprise-cta" onClick={openSurprise}>
        <span className="surprise-cta__mark" aria-hidden>✦</span>
        <span>
          <b>Şaşırt beni</b>
          <span>Günde bir kez, zevkinize göre sıra dışı tek bir etkinlik.</span>
        </span>
      </button>

      <IdeasPanel
        listId={me?.listId ?? null}
        names={new Map([[me?.id ?? '', me?.name ?? ''], [me?.couple?.partner.id ?? '', partnerName ?? '']])}
        region={region}
        city={t?.regions[region] ?? catalog?.regions[region] ?? ''}
        events={upcoming}
        trending={t}
        catalog={catalog}
      />

      {best.length > 0 && (
        <section>
          <div className="block__head">
            <h2>{pair && partner ? 'İkinize uygun' : 'Sana uygun'}</h2>
          </div>
          <div className="cards">{best.map((entry) => renderCard(entry))}</div>
          <p className="foot">Test cevaplarınıza göre seçildi. Kalbe bastıklarınız listenize eklenir.</p>
        </section>
      )}

      {quiz && <TasteQuiz initial={mine} partnerName={partnerName ?? undefined} onClose={() => setQuiz(false)} />}
    </div>
  )
}

function SharedChips({ profile }: { profile: Profile }) {
  const rows = sharedLikes(profile)
  if (rows.length === 0) {
    return <p className="hint">Cevaplarınızda ortak bir şey çıkmadı; öneriler ikinizin sevdiklerinden karışık gelir.</p>
  }
  return (
    <dl className="shared">
      {rows.map(({ question, labels }) => (
        <div className="shared__row" key={question.id}>
          <dt>{question.short}</dt>
          <dd>{labels.join(', ')}</dd>
        </div>
      ))}
    </dl>
  )
}

/** The catalogue and trending entries with the best score, up to 20, liked ones included. */
function suiting(t: Trending | null, catalog: Catalog | null, region: string, profile: Profile, index: TagIndex): TrendEntry[] {
  const all: TrendEntry[] = [
    ...(catalog ? activityPicks(catalog) : []),
    ...(t?.movies ?? []),
    ...(t?.series ?? []),
    ...(t?.events[region] ?? []),
    ...(catalog?.movies ?? []).flatMap((g) => g.items),
    ...(catalog?.series ?? []).flatMap((g) => g.items),
    ...(catalog?.events[region] ?? []).flatMap((g) => g.items),
    ...Object.values(catalog?.places ?? {}).flatMap((byRegion) => (byRegion[region] ?? []).flatMap((g) => g.items)),
  ]
  const now = Date.now() - 3600000
  const seen = new Set<string>()
  const fresh = all.filter((e) => (!e.when || new Date(e.when).getTime() > now) && !seen.has(e.id) && (seen.add(e.id), true))
  // Mixed kinds, best of each first, so one long shelf does not fill the whole row.
  const byKind = new Map<string, TrendEntry[]>()
  for (const e of rank(fresh, profile, index)) {
    if (score(tagsOf(e, index), profile) < 3) continue
    const list = byKind.get(e.kind) ?? []
    if (list.length < 6) byKind.set(e.kind, [...list, e])
  }
  const shelves = [...byKind.values()]
  const out: TrendEntry[] = []
  for (let i = 0; out.length < 20 && shelves.some((l) => i < l.length); i++) {
    for (const l of shelves) if (i < l.length && out.length < 20) out.push(l[i])
  }
  return out
}

function IdeasPanel({
  listId,
  names,
  region,
  city,
  events,
  trending,
  catalog,
}: {
  listId: string | null
  names: Map<string, string>
  region: string
  city: string
  events: TrendEntry[]
  trending: Trending | null
  catalog: Catalog | null
}) {
  const [state, retry] = useIdeas(listId)
  const [wish, setWish] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const sets = state.status === 'ready' ? state.sets : []
  const left = Math.max(0, DAILY_IDEAS - usedToday(sets))
  const [latest, ...older] = sets

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (busy || left === 0) return
    setBusy(true)
    setError('')
    try {
      await askIdeas({ region, city, wish, events })
      setWish('')
      retry()
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="panel ideas">
      <div className="ideas__head">
        <h2>Bize özel öner</h2>
        <p className="hint">
          Yapay zekâ zevklerinize, listenize, şehre ve mevsime bakıp yeni fikirler üretir.{' '}
          {state.status === 'ready' && (left > 0 ? `Bugün ${left} hakkınız kaldı.` : 'Bugünlük hakkınız bitti; yarın yeniden deneyin.')}
        </p>
      </div>
      <form className="ideas__form" onSubmit={submit}>
        <label className="sr" htmlFor="wish">Bugün nasıl bir şey istersiniz?</label>
        <input
          id="wish"
          className="input"
          value={wish}
          maxLength={200}
          placeholder="İsteğe bağlı: yağmurlu pazar, evde, ucuz…"
          onChange={(e) => setWish(e.target.value)}
        />
        <button className="btn btn--primary" disabled={busy || left === 0}>{busy ? 'Düşünüyor…' : 'Öner'}</button>
      </form>
      {busy && <p className="hint" aria-live="polite">Fikirler hazırlanıyor, birkaç saniye sürebilir.</p>}
      {error && <p className="ideas__error" role="alert">{error}</p>}
      {state.status === 'error' && (
        <p className="hint">Önceki öneriler yüklenemedi. <button className="link" onClick={retry}>Yeniden dene</button></p>
      )}

      {latest && <IdeaRound set={latest} names={names} trending={trending} catalog={catalog} />}
      {older.length > 0 && (
        <details className="ideas__older">
          <summary>Önceki öneriler ({older.length})</summary>
          {older.map((s) => <IdeaRound key={s.id} set={s} names={names} trending={trending} catalog={catalog} />)}
        </details>
      )}
      <p className="foot">Öneriler yapay zekâyla (Claude) üretilir; mekan ve saatleri gitmeden önce kontrol edin.</p>
    </section>
  )
}

function IdeaRound({ set, names, trending, catalog }: { set: IdeaSet; names: Map<string, string>; trending: Trending | null; catalog: Catalog | null }) {
  const who = (set.created_by && names.get(set.created_by)) || ''
  return (
    <div className="ideas__round">
      <p className="ideas__when">
        {stamp(set.created_at)}{who ? ` · ${who} istedi` : ''}{set.wish ? ` · “${set.wish}”` : ''}
      </p>
      <ul className="ideas__list">
        {set.ideas.map((idea, i) => <IdeaCard key={i} idea={idea} entry={idea.ref ? findEntry(idea.ref, trending, catalog) : undefined} />)}
      </ul>
    </div>
  )
}

function IdeaCard({ idea, entry }: { idea: Idea; entry?: TrendEntry }) {
  const { doc } = useStore()
  const inList = liveItems(doc).some((i) =>
    entry ? i.ref === entry.id : i.title.toLocaleLowerCase('tr') === idea.title.toLocaleLowerCase('tr'),
  )
  const add = () => {
    if (entry) saveTrending(entry)
    else addItem({ kind: idea.kind === 'event' ? 'activity' : idea.kind, title: idea.title, note: idea.note, meta: idea.meta })
  }
  return (
    <li className="idea">
      <div className="idea__top">
        <span className="pill">{KIND_LABEL[idea.kind] ?? 'Fikir'}</span>
        {idea.meta && <span className="idea__meta">{idea.meta}</span>}
      </div>
      <h3 className="idea__title">
        {entry ? <a className="link" href={detailHref(entry.id)}>{idea.title}</a> : idea.title}
      </h3>
      {idea.note && <p className="idea__note">{idea.note}</p>}
      {idea.about && <p className="idea__about">{idea.about}</p>}
      <button className="btn btn--small btn--ghost idea__add" disabled={inList} onClick={add}>
        {inList ? 'Listede' : 'Listeye ekle'}
      </button>
    </li>
  )
}
