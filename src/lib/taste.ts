import type { Catalog, Item, TrendEntry } from './types'

/**
 * The taste test: a handful of tap-to-answer questions. Answers are stored on the profile
 * as option ids per question; the partner sees them too, and the couple's shared tastes
 * are worked out from both.
 */
export interface Tastes {
  v: 1
  answers: Record<string, string[]>
  /** ISO time of the last save. */
  at: string
}

export interface Option {
  id: string
  label: string
}

export interface Question {
  id: string
  title: string
  /** One word for summaries. */
  short: string
  hint: string
  /** One answer only. */
  single?: boolean
  options: Option[]
}

const opts = (labels: string[]): Option[] => labels.map((label) => ({ id: label, label }))

/** Film and series genres use the catalogue's own category names, so they match its shelves. */
export const QUESTIONS: Question[] = [
  {
    id: 'evening',
    title: 'Güzel bir akşam nasıl geçer?',
    short: 'Akşam',
    hint: 'Birden fazla seçebilirsin.',
    options: [
      { id: 'home', label: 'Evde, rahat rahat' },
      { id: 'calm', label: 'Dışarıda, sakin bir yerde' },
      { id: 'lively', label: 'Dışarıda, hareketli bir yerde' },
      { id: 'nature', label: 'Doğada, açık havada' },
    ],
  },
  {
    id: 'pace',
    title: 'Ne kadar macera?',
    short: 'Tempo',
    hint: 'Bir tane seç.',
    single: true,
    options: [
      { id: 'calm', label: 'Sakin ve keyifli' },
      { id: 'some', label: 'Biraz heyecan iyidir' },
      { id: 'wild', label: 'Adrenalin olsun' },
    ],
  },
  {
    id: 'budget',
    title: 'Bütçe?',
    short: 'Bütçe',
    hint: 'Bir tane seç.',
    single: true,
    options: [
      { id: 'free', label: 'Bedava ya da ucuz' },
      { id: 'mid', label: 'Orta' },
      { id: 'treat', label: 'Arada bir şımartırız' },
    ],
  },
  {
    id: 'activities',
    title: 'Hangileri sana göre?',
    short: 'Aktiviteler',
    hint: 'Birlikte yapmaktan hoşlanacağın şeyler.',
    options: opts([
      'Doğa yürüyüşü',
      'Bisiklet',
      'Piknik',
      'Spor yapmak',
      'Kutu oyunu ve oyun gecesi',
      'Birlikte yemek yapmak',
      'Sanat ve el işi',
      'Müze ve sergi gezmek',
      'Kitapçı ve kafe turu',
      'Fotoğraf çekmek',
      'Kısa kaçamak ve gezi',
      'Yeni bir şey öğrenmek',
    ]),
  },
  {
    id: 'movies',
    title: 'Hangi filmler?',
    short: 'Filmler',
    hint: 'Severek izlediğin türler.',
    options: opts([
      'Komedi', 'Romantik', 'Dram', 'Aksiyon', 'Macera', 'Bilim-Kurgu', 'Fantastik', 'Gerilim',
      'Gizem', 'Suç', 'Korku', 'Animasyon', 'Aile', 'Belgesel', 'Tarih', 'Müzik', 'Savaş',
    ]),
  },
  {
    id: 'series',
    title: 'Hangi diziler?',
    short: 'Diziler',
    hint: 'Severek izlediğin türler.',
    options: opts([
      'Komedi', 'Dram', 'Suç', 'Gizem', 'Aksiyon & Macera', 'Bilim Kurgu & Fantazi', 'Animasyon',
      'Belgesel', 'Gerçeklik', 'Savaş & Politik', 'Pembe Dizi',
    ]),
  },
  {
    id: 'events',
    title: 'Hangi etkinlikler?',
    short: 'Etkinlikler',
    hint: 'Bilet alıp gideceğin şeyler.',
    options: opts([
      'Konser', 'Tiyatro', 'Stand-up', 'Müzikal', 'Bale ve dans', 'Sergi', 'Müze', 'Atölye',
      'Film gösterimi', 'Parti', 'Spor maçı', 'Konferans', 'Fuar',
    ]),
  },
  {
    id: 'music',
    title: 'Hangi müzik?',
    short: 'Müzik',
    hint: 'Konser önerileri buna göre gelir.',
    options: opts([
      'Pop', 'Rock', 'Alternatif', 'Caz', 'Elektronik', 'Rap ve hip-hop', 'Türk sanat ve halk müziği',
      'Klasik müzik', 'Metal', 'Dünya müziği', 'Latin ve tango',
    ]),
  },
  {
    id: 'food',
    title: 'Dışarıda ne yenir?',
    short: 'Yemek',
    hint: 'Sevdiğin mekanlar.',
    options: opts(['Kebap ve et', 'Balık', 'Lokanta', 'Dünya mutfağı', 'Kafe ve bar', 'Tatlıcılar']),
  },
  {
    id: 'avoid',
    title: 'Bunlardan uzak duralım',
    short: 'Uzak dur',
    hint: 'Hiç istemediklerin. Boş bırakabilirsin.',
    options: opts([
      'Korku', 'Kalabalık yerler', 'Gürültülü mekanlar', 'Geç saatler', 'Uzun yolculuk',
      'Pahalı yerler', 'Alkollü mekanlar', 'Spor maçları',
    ]),
  },
]

const QUESTION = new Map(QUESTIONS.map((q) => [q.id, q]))

export function labelOf(questionId: string, optionId: string): string {
  return QUESTION.get(questionId)?.options.find((o) => o.id === optionId)?.label ?? optionId
}

export function isTastes(value: unknown): value is Tastes {
  return Boolean(value && typeof value === 'object' && (value as Tastes).v === 1 && (value as Tastes).answers)
}

export function answered(t: Tastes | null | undefined): number {
  if (!t) return 0
  return QUESTIONS.filter((q) => (t.answers[q.id]?.length ?? 0) > 0).length
}

// Matching -------------------------------------------------------------------------------

/** What an entry is about, as "question:option" tags. */
export type Tag = `${string}:${string}`

/** Catalogue genre and place group of every entry, built once per catalogue. */
export interface TagIndex {
  byId: Map<string, Tag[]>
}

const EVENT_TAG: Record<string, Tag[]> = {
  Tiyatro: ['events:Tiyatro'],
  'Çocuk tiyatrosu': ['events:Tiyatro'],
  'Stand-up': ['events:Stand-up'],
  Müzikal: ['events:Müzikal'],
  'Bale ve dans': ['events:Bale ve dans'],
  'Latin ve tango': ['events:Bale ve dans', 'music:Latin ve tango'],
  Sergi: ['events:Sergi', 'activities:Müze ve sergi gezmek'],
  Müze: ['events:Müze', 'activities:Müze ve sergi gezmek'],
  Atölye: ['events:Atölye', 'activities:Sanat ve el işi'],
  'Film gösterimi': ['events:Film gösterimi'],
  Parti: ['events:Parti'],
  Basketbol: ['events:Spor maçı'],
  'E-spor': ['events:Spor maçı'],
  Spor: ['events:Spor maçı'],
  Konferans: ['events:Konferans', 'activities:Yeni bir şey öğrenmek'],
  Fuar: ['events:Fuar'],
  Gösteri: ['events:Müzikal'],
}

const PLACE_TAG: Record<string, (group: string) => Tag[]> = {
  walk: (group) => (group === 'Şehir içi' ? ['activities:Doğa yürüyüşü', 'evening:calm'] : ['activities:Doğa yürüyüşü', 'evening:nature']),
  food: (group) => [`food:${group}`],
  dessert: () => ['food:Tatlıcılar'],
}

/** Things someone said they would rather avoid, as the tags they rule out. */
const AVOID_TAG: Record<string, Tag[]> = {
  Korku: ['movies:Korku'],
  'Gürültülü mekanlar': ['events:Parti'],
  'Kalabalık yerler': ['events:Fuar'],
  'Alkollü mekanlar': ['events:Parti', 'food:Kafe ve bar'],
  'Spor maçları': ['events:Spor maçı'],
  'Pahalı yerler': ['budget:treat'],
  'Uzun yolculuk': ['activities:Kısa kaçamak ve gezi'],
}

export function buildTagIndex(c: Catalog | null): TagIndex {
  const byId = new Map<string, Tag[]>()
  const add = (id: string, tags: Tag[]) => byId.set(id, [...(byId.get(id) ?? []), ...tags])
  if (!c) return { byId }
  for (const g of c.activities ?? []) for (const e of g.items) add(e.id, (e.tags ?? []) as Tag[])
  for (const g of c.movies ?? []) for (const e of g.items) add(e.id, [`movies:${g.name}`])
  for (const g of c.series ?? []) for (const e of g.items) add(e.id, [`series:${g.name}`])
  for (const [section, byRegion] of Object.entries(c.places ?? {})) {
    for (const groups of Object.values(byRegion)) {
      for (const g of groups) for (const e of g.items) add(e.id, PLACE_TAG[section]?.(g.name) ?? [])
    }
  }
  return { byId }
}

/** An event's kind and, for concerts, its music genre come from its "Konser · Rock" line. */
function eventTags(meta: string | undefined): Tag[] {
  if (!meta) return []
  const [head, rest] = meta.split(' · ')
  if (head === 'Konser') return ['events:Konser', ...(rest ? [`music:${rest}` as Tag] : [])]
  return EVENT_TAG[head] ?? []
}

export function tagsOf(entry: Item | TrendEntry, index: TagIndex): Tag[] {
  const id = ('ref' in entry && entry.ref) || entry.id
  const tags = [...(index.byId.get(id) ?? [])]
  if (entry.kind === 'event') tags.push(...eventTags(entry.meta))
  return tags
}

/** One or two people's answers, ready to score entries against. */
export interface Profile {
  people: number
  /** How many of them picked each tag. */
  likes: Map<Tag, number>
  /** Tags someone wants to avoid. */
  avoid: Set<Tag>
  /** Questions everyone answered, so an unpicked option there counts as a mild no. */
  allAnswered: Set<string>
}

export function profileOf(list: (Tastes | null | undefined)[]): Profile | null {
  const people = list.filter(isTastes)
  if (people.length === 0) return null
  const likes = new Map<Tag, number>()
  const avoid = new Set<Tag>()
  for (const t of people) {
    for (const [q, ids] of Object.entries(t.answers)) {
      if (q === 'avoid') {
        for (const id of ids) for (const tag of AVOID_TAG[id] ?? []) avoid.add(tag)
        continue
      }
      for (const id of ids) likes.set(`${q}:${id}`, (likes.get(`${q}:${id}`) ?? 0) + 1)
    }
  }
  const allAnswered = new Set(
    QUESTIONS.filter((q) => q.id !== 'avoid' && people.every((t) => (t.answers[q.id]?.length ?? 0) > 0)).map((q) => q.id),
  )
  return { people: people.length, likes, avoid, allAnswered }
}

/**
 * How well an entry suits them: a tag everyone likes counts most, one liked by one of two
 * counts a little, a tag in a question everyone answered but nobody picked counts a little
 * against, and anything someone wants to avoid sinks to the bottom. Untagged entries score 0.
 */
export function score(tags: Tag[], p: Profile): number {
  let s = 0
  for (const tag of tags) {
    if (p.avoid.has(tag)) return -10
    const n = p.likes.get(tag) ?? 0
    if (n >= p.people) s += 3
    else if (n > 0) s += 1
    else if (p.allAnswered.has(tag.split(':')[0])) s -= 0.5
  }
  return s
}

/** Entries best first; avoided ones are dropped, ties keep their original order. */
export function rank<T extends Item | TrendEntry>(entries: T[], p: Profile | null, index: TagIndex): T[] {
  if (!p) return entries
  return entries
    .map((e, i) => ({ e, i, s: score(tagsOf(e, index), p) }))
    .filter((x) => x.s > -10)
    .sort((a, b) => b.s - a.s || a.i - b.i)
    .map((x) => x.e)
}

/** What both picked, question by question; for one person, everything they picked. */
export function sharedLikes(p: Profile): { question: Question; labels: string[] }[] {
  return QUESTIONS.filter((q) => q.id !== 'avoid')
    .map((question) => ({
      question,
      labels: question.options.filter((o) => (p.likes.get(`${question.id}:${o.id}`) ?? 0) >= p.people).map((o) => o.label),
    }))
    .filter((row) => row.labels.length > 0)
}

/** More picks from the catalogue shelves they like: up to perGenre from each liked film, series and event genre. */
export function favouredPicks(c: Catalog, region: string, p: Profile, perGenre = 4): TrendEntry[] {
  const liked = (q: string, name: string) => (p.likes.get(`${q}:${name}`) ?? 0) > 0
  const out: TrendEntry[] = []
  for (const g of c.movies ?? []) if (liked('movies', g.name)) out.push(...g.items.slice(0, perGenre))
  for (const g of c.series ?? []) if (liked('series', g.name)) out.push(...g.items.slice(0, perGenre))
  for (const g of c.events?.[region] ?? []) {
    if (eventTags(g.items[0]?.meta).some((t) => (p.likes.get(t) ?? 0) > 0)) out.push(...g.items.slice(0, perGenre))
  }
  for (const [section, byRegion] of Object.entries(c.places ?? {})) {
    for (const g of byRegion[region] ?? []) {
      if ((PLACE_TAG[section]?.(g.name) ?? []).some((t) => (p.likes.get(t) ?? 0) > 0)) out.push(...g.items.slice(0, 2))
    }
  }
  return out
}
