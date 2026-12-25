import { fetchData } from './platform'
import { shuffle } from './tournament'
import type { Catalog, Item, Trending, TrendEntry } from './types'

export const TRENDING_COUNT = 10

export async function loadTrending(): Promise<Trending> {
  const res = await fetchData('trending.json')
  if (!res.ok) throw new Error(`trending ${res.status}`)
  return (await res.json()) as Trending
}

let catalog: Promise<Catalog> | null = null

/** The category catalogue is a few hundred entries, so it is fetched once and only when asked for. */
export function loadCatalog(): Promise<Catalog> {
  catalog ??= fetchData('catalog.json')
    .then((res) => {
      if (!res.ok) throw new Error(`catalog ${res.status}`)
      return res.json() as Promise<Catalog>
    })
    .catch((err) => {
      catalog = null
      throw err
    })
  return catalog
}

function seeded(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296
    return seed / 4294967296
  }
}

/**
 * Today's ten: four events in the chosen region, three films, three series. The pick is
 * stable for the day and rotates through the weekly pool from one day to the next.
 * A group that is short is topped up from the others.
 */
export function todaysTen(t: Trending, region: string, now = new Date()): TrendEntry[] {
  const day = Math.floor((now.getTime() - now.getTimezoneOffset() * 60000) / 86400000)
  const rand = seeded(day)
  const upcoming = (t.events[region] ?? []).filter((e) => !e.when || new Date(e.when).getTime() > now.getTime() - 3600000)
  const pools = [shuffle(upcoming, rand), shuffle(t.movies ?? [], rand), shuffle(t.series ?? [], rand)]
  const want = [4, 3, 3]
  const picked: TrendEntry[][] = pools.map((p, i) => p.splice(0, want[i]))
  let missing = TRENDING_COUNT - picked.reduce((n, p) => n + p.length, 0)
  while (missing > 0) {
    const pool = pools.filter((p) => p.length > 0).sort((a, b) => b.length - a.length)[0]
    if (!pool) break
    picked[pools.indexOf(pool)].push(pool.shift() as TrendEntry)
    missing -= 1
  }
  return picked.flat()
}

function interleave<T>(lists: T[][]): T[] {
  const out: T[] = []
  for (let i = 0; lists.some((l) => i < l.length); i++) {
    for (const l of lists) if (i < l.length) out.push(l[i])
  }
  return out
}

/** Everything trending this week for a region: today's ten first, then the rest of the weekly pool. */
export function weeklyPool(t: Trending, region: string, now = new Date()): TrendEntry[] {
  const ten = todaysTen(t, region, now)
  const seen = new Set(ten.map((e) => e.id))
  const upcoming = (t.events[region] ?? []).filter((e) => !e.when || new Date(e.when).getTime() > now.getTime() - 3600000)
  return [...ten, ...interleave([upcoming, t.movies ?? [], t.series ?? []]).filter((e) => !seen.has(e.id))]
}

/** Still to come (or began within the hour); things without a date always are. */
export function notOver(e: { when?: string }, now = Date.now()): boolean {
  return !e.when || new Date(e.when).getTime() > now - 3600000
}

/** Suits the month we are in. */
export function inSeason(e: TrendEntry, now = new Date()): boolean {
  return !e.months || e.months.includes(now.getMonth() + 1)
}

/** What suits the time of year first; nothing is dropped. */
export function seasonFirst(items: TrendEntry[], now = new Date()): TrendEntry[] {
  return [...items.filter((e) => inSeason(e, now)), ...items.filter((e) => !inSeason(e, now))]
}

/** Every hand-picked activity that suits the time of year, a bit of each group in turn. */
export function activityPicks(c: Catalog, now = new Date()): TrendEntry[] {
  return interleave((c.activities ?? []).map((g) => g.items.filter((e) => inSeason(e, now))))
}

/** One of each kind in turn, keeping the order within a kind, so no single kind fills a deck. */
export function mixKinds<T extends { kind: string }>(items: T[]): T[] {
  const byKind = new Map<string, T[]>()
  for (const i of items) byKind.set(i.kind, [...(byKind.get(i.kind) ?? []), i])
  return interleave([...byKind.values()])
}

/** The top couple of every category on every shelf, mixed, to fill a large deck. */
export function catalogPicks(c: Catalog, region: string, perGenre = 2): TrendEntry[] {
  const shelves = [c.movies ?? [], c.series ?? [], c.events?.[region] ?? [], ...Object.values(c.places ?? {}).map((byRegion) => byRegion[region] ?? [])]
  return interleave(shelves.map((genres) => interleave(genres.map((g) => g.items.slice(0, perGenre)))))
}

/** Looks an entry up by id in everything that was fetched; the copy with the fuller description wins. */
export function findEntry(id: string, t: Trending | null, c: Catalog | null): TrendEntry | undefined {
  const lists: TrendEntry[][] = []
  if (t) lists.push(t.movies ?? [], t.series ?? [], ...Object.values(t.events ?? {}))
  if (c) {
    const genres = [...(c.activities ?? []), ...(c.movies ?? []), ...(c.series ?? []), ...Object.values(c.events ?? {}).flat(), ...Object.values(c.places ?? {}).flatMap((byRegion) => Object.values(byRegion).flat())]
    lists.push(...genres.map((g) => g.items))
  }
  let found: TrendEntry | undefined
  for (const list of lists) {
    const hit = list.find((e) => e.id === id)
    if (hit && (!found || (hit.about && !found.about))) found = hit
  }
  return found
}

export function trendToItem(e: TrendEntry): Item {
  return { ...e, source: 'trending', createdAt: 0, updatedAt: 0 }
}
