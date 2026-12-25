import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { TrendingState } from '../App'
import { Cover } from '../components/Cover'
import { detailHref } from '../components/Dock'
import { IconHeart } from '../components/Icons'
import { subline } from '../components/ItemRow'
import { useAccount } from '../lib/account'
import { stamp } from '../lib/format'
import { liveItems, removeItem, saveTrending, updateSettings, useStore } from '../lib/store'
import { activityPicks, inSeason, loadCatalog, notOver, seasonFirst } from '../lib/trending'
import type { Catalog, Genre, Item, TrendEntry } from '../lib/types'
import { ForYou } from './ForYou'

type SectionId = 'top' | 'foryou' | 'activities' | 'places' | 'events' | 'movies' | 'series'
type CatalogState = { status: 'loading' | 'error' } | { status: 'ready'; data: Catalog }

const SECTIONS: { id: SectionId; label: string }[] = [
  { id: 'top', label: 'Öne çıkanlar' },
  { id: 'activities', label: 'Aktiviteler' },
  { id: 'places', label: 'Mekanlar' },
  { id: 'events', label: 'Etkinlikler' },
  { id: 'movies', label: 'Filmler' },
  { id: 'series', label: 'Diziler' },
  { id: 'foryou', label: 'Size özel' },
]

/** Sections whose content depends on the chosen city. */
const LOCAL: SectionId[] = ['top', 'places', 'events', 'foryou']

const PLACE_SHELVES: { id: string; name: string }[] = [
  { id: 'walk', name: 'Yürüyüş parkları' },
  { id: 'food', name: 'Yemek' },
  { id: 'dessert', name: 'Tatlı' },
]

/** How many cards a shelf on the first page shows before "Tümü". */
const SHELF = 10

// Where the reader was, so coming back from a detail page lands on the same card.
const memory: { section: SectionId; picked: Partial<Record<SectionId, string>>; scrollY: number } = { section: 'top', picked: {}, scrollY: 0 }

/**
 * Everything there is to choose from. The first page shows one shelf of each kind; the
 * tabs open a kind on its own, with its categories. The heart puts a card on the list.
 */
export function ExploreScreen({ trending }: { trending: TrendingState }) {
  const { doc, settings } = useStore()
  const account = useAccount()
  const untested = account.status === 'signedIn' && Boolean(account.me) && !account.me?.tastes
  const saved = useMemo(() => new Map(liveItems(doc).filter((i) => i.ref).map((i) => [i.ref as string, i])), [doc])
  const [section, setSection] = useState<SectionId>(memory.section)
  const [picked, setPicked] = useState(memory.picked)
  const [catalog, setCatalog] = useState<CatalogState>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)
  const tabs = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let alive = true
    setCatalog((prev) => (prev.status === 'ready' ? prev : { status: 'loading' }))
    loadCatalog()
      .then((data) => alive && setCatalog({ status: 'ready', data }))
      .catch(() => alive && setCatalog({ status: 'error' }))
    return () => {
      alive = false
    }
  }, [attempt])

  useEffect(() => {
    memory.section = section
    memory.picked = picked
  }, [section, picked])

  const region = settings.region
  const week = trending.status === 'ready' ? trending.data : null
  const data = catalog.status === 'ready' ? catalog.data : null
  const regions = week?.regions ?? data?.regions ?? null
  const city = regions?.[region] ?? ''

  const groups = useMemo(() => {
    const upcoming = (list: TrendEntry[]) => list.filter((e) => notOver(e))
    const filled = (list: Genre[]) => list.filter((g) => g.items.length > 0)
    const activities = data?.activities ?? []
    const all = activities.flatMap((g) => g.items)
    return {
      activities: filled([
        { id: 'loved', name: 'Çok sevilenler', items: seasonFirst(all.filter((e) => e.why)) },
        { id: 'free', name: 'Bedava', items: seasonFirst(all.filter((e) => e.tags?.includes('budget:free'))) },
        ...activities.map((g) => ({ ...g, items: seasonFirst(g.items) })),
      ]),
      places: filled(PLACE_SHELVES.map((s) => ({ ...s, items: (data?.places?.[s.id]?.[region] ?? []).flatMap((g) => g.items) }))),
      events: filled([
        { id: 'week', name: 'Bu hafta', items: upcoming(week?.events[region] ?? []) },
        ...(data?.events?.[region] ?? []).map((g) => ({ ...g, items: upcoming(g.items) })),
      ]),
      movies: filled([{ id: 'week', name: 'Bu hafta', items: week?.movies ?? [] }, ...(data?.movies ?? [])]),
      series: filled([{ id: 'week', name: 'Bu hafta', items: week?.series ?? [] }, ...(data?.series ?? [])]),
    }
  }, [data, week, region])

  const seasonal = useMemo(() => (data ? activityPicks(data).filter((e) => e.months) : []), [data])

  const shelves: { title: string; hint?: string; items: TrendEntry[]; to: SectionId; group?: string }[] = [
    { title: 'Herkesin sevdiği aktiviteler', hint: 'Sosyal medyada ve araştırmalarda öne çıkanlar', items: (groups.activities.find((g) => g.id === 'loved')?.items ?? []).filter((e) => inSeason(e)), to: 'activities', group: 'loved' },
    { title: 'Tam mevsimi', items: seasonal, to: 'activities' },
    { title: city ? `Bu hafta: ${city}` : 'Bu hafta', hint: 'Bilet alıp gidebileceğiniz etkinlikler', items: week?.events[region] ? groups.events[0]?.items ?? [] : [], to: 'events' },
    { title: 'Gezilecek yerler', items: groups.places[0]?.items ?? [], to: 'places' },
    { title: 'Bedava planlar', items: (groups.activities.find((g) => g.id === 'free')?.items ?? []).filter((e) => inSeason(e) && !e.why && !e.months), to: 'activities', group: 'free' },
    { title: 'Haftanın filmleri', items: week?.movies ?? [], to: 'movies' },
    { title: 'Haftanın dizileri', items: week?.series ?? [], to: 'series' },
  ]

  const sections = SECTIONS.filter((s) => s.id !== 'places' || groups.places.length > 0)
  const open: SectionId = sections.some((s) => s.id === section) ? section : 'top'
  const list = open === 'top' || open === 'foryou' ? [] : groups[open]
  const group = list.find((g) => g.id === picked[open]) ?? list[0]

  const go = (to: SectionId, groupId?: string) => {
    setSection(to)
    if (groupId) setPicked((p) => ({ ...p, [to]: groupId }))
    window.scrollTo(0, 0)
  }

  // The open tab may sit off the edge of a narrow screen.
  useEffect(() => {
    tabs.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest', inline: 'center' })
  }, [open])

  // Back from a detail page: once the cards are there again, return to where the reader was.
  const ready = open === 'foryou' || (open === 'top' ? Boolean(data && trending.status !== 'loading') : Boolean(group))
  useEffect(() => {
    if (!ready || memory.scrollY === 0) return
    window.scrollTo(0, memory.scrollY)
    memory.scrollY = 0
  }, [ready])

  const loading = !ready && (catalog.status === 'loading' || trending.status === 'loading')
  const card = (entry: TrendEntry) => {
    const mine = saved.get(entry.id)
    return <PickCard key={entry.id} item={entry} saved={Boolean(mine)} onToggle={() => (mine ? removeItem(mine.id) : saveTrending(entry))} />
  }

  return (
    <div className="page">
      <header className="title">
        <h1>Keşfet</h1>
        {regions && LOCAL.includes(open) && (
          <label className="select select--quiet">
            <span className="sr">Şehir</span>
            <select value={region} onChange={(e) => updateSettings({ region: e.target.value })}>
              {Object.entries(regions).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
            </select>
          </label>
        )}
      </header>

      <div className="tabs" role="tablist" aria-label="Bölüm" ref={tabs}>
        {sections.map((s) => (
          <button key={s.id} role="tab" aria-selected={open === s.id} className="tab" onClick={() => go(s.id)}>{s.label}</button>
        ))}
      </div>

      {loading && <LoadingCards />}

      {!loading && open === 'top' && (
        <div className="shelves">
          {untested && (
            <button className="panel nudge" onClick={() => go('foryou')}>
              <span><b>Size göre önerelim mi?</b><span>10 kısa soru, bir dakika.</span></span>
              <span className="shelf__all">Teste git</span>
            </button>
          )}
          {shelves.filter((s) => s.items.length > 0).map((s) => (
            <Shelf key={s.title} title={s.title} hint={s.hint} onAll={() => go(s.to, s.group)}>
              {s.items.slice(0, SHELF).map(card)}
            </Shelf>
          ))}
          {shelves.every((s) => s.items.length === 0) && <Failed onRetry={() => setAttempt(attempt + 1)} />}
        </div>
      )}

      {open === 'foryou' && <ForYou trending={trending} catalog={data} region={region} renderCard={card} />}

      {!loading && open !== 'top' && open !== 'foryou' && !group &&
        (catalog.status === 'error' ? (
          <Failed onRetry={() => setAttempt(attempt + 1)} />
        ) : (
          <p className="empty">{open === 'events' ? 'Bu şehirde yakında satışta etkinlik yok. Yukarıdan başka bir şehir seçebilirsiniz.' : 'Bu bölümün içeriği henüz gelmedi.'}</p>
        ))}

      {!loading && group && (
        <>
          {list.length > 1 && (
            <div className="chiprow" role="radiogroup" aria-label="Kategori">
              {list.map((g) => (
                <button key={g.id} role="radio" aria-checked={g.id === group.id} className="chip chip--pick" onClick={() => setPicked({ ...picked, [open]: g.id })}>
                  {g.name}
                </button>
              ))}
            </div>
          )}
          <div className="cards">{group.items.map(card)}</div>
          <p className="foot">{footnote(open, group, data)}</p>
        </>
      )}
    </div>
  )
}

/** Where a page of cards comes from, in one line. */
function footnote(section: SectionId, group: Genre, data: Catalog | null): string {
  const updated = data ? ` Güncellendi: ${stamp(data.updatedAt)}.` : ''
  switch (section) {
    case 'activities':
      return 'Elle seçildi. Her kartın içinde neden sevildiği ya da nasıl yapılacağı yazar. Fotoğraflar Pexels’ten, temsilidir.'
    case 'places':
      return group.items.some((i) => i.illustrated)
        ? 'Elle seçilmiş liste, sıralama değil. Fotoğrafı olmayan yerlerde yapay zekâyla üretilmiş temsili görsel var.'
        : 'Elle seçilmiş liste, sıralama değil.'
    case 'events':
      return `Biletix’te satışta olan etkinlikler.${updated}`
    default:
      return `Şu an en çok ilgi görenler.${updated}`
  }
}

function Failed({ onRetry }: { onRetry: () => void }) {
  return <p className="empty">Liste şu an yüklenemedi. <button className="link" onClick={onRetry}>Yeniden dene</button></p>
}

/** One row of cards that scrolls sideways, with a way to see the whole kind. */
function Shelf({ title, hint, onAll, children }: { title: string; hint?: string; onAll: () => void; children: ReactNode }) {
  return (
    <section className="shelf">
      <header className="shelf__head">
        <div>
          <h2>{title}</h2>
          {hint && <p>{hint}</p>}
        </div>
        <button className="shelf__all" aria-label={`${title}: tümünü gör`} onClick={onAll}>Tümü</button>
      </header>
      <div className="shelf__row">{children}</div>
    </section>
  )
}

function LoadingCards() {
  return (
    <div className="cards" aria-busy="true">
      {Array.from({ length: 6 }, (_, i) => <div className="tile tile--loading" key={i} />)}
    </div>
  )
}

function PickCard({ item, saved, onToggle }: { item: Item | TrendEntry; saved: boolean; onToggle: () => void }) {
  return (
    <article className="tile">
      <a
        className="tile__link"
        href={detailHref(item.id)}
        onClick={() => {
          memory.scrollY = window.scrollY
        }}
      >
        <Cover src={item.image} title={item.title} kind={item.kind} className="tile__img" />
        <div className="tile__text">
          <h3 className="tile__title">{item.title}</h3>
          <p className="tile__sub">{subline(item, item.kind === 'event')}</p>
        </div>
      </a>
      <button
        className={`like${saved ? ' like--on' : ''}`}
        aria-pressed={saved}
        aria-label={saved ? `${item.title}: listeden çıkar` : `${item.title}: listeye ekle`}
        onClick={onToggle}
      >
        <IconHeart filled={saved} />
      </button>
    </article>
  )
}
