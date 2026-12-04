import { describe, expect, it } from 'vitest'
import { buildTagIndex, favouredPicks, profileOf, rank, sharedLikes, tagsOf, type Tastes } from './taste'
import type { Catalog, TrendEntry } from './types'

const t = (answers: Record<string, string[]>): Tastes => ({ v: 1, answers, at: '2026-12-04T00:00:00Z' })

const entry = (id: string, kind: TrendEntry['kind'], meta?: string): TrendEntry => ({ id, kind, title: id, meta })

const catalog: Catalog = {
  updatedAt: '',
  regions: { ANKARA: 'Ankara' },
  sources: {},
  movies: [
    { id: '35', name: 'Komedi', items: [entry('m-comedy', 'movie')] },
    { id: '27', name: 'Korku', items: [entry('m-horror', 'movie')] },
    { id: '18', name: 'Dram', items: [entry('m-drama', 'movie')] },
  ],
  series: [],
  events: { ANKARA: [{ id: 'Caz', name: 'Caz', items: [entry('e-jazz', 'event', 'Konser · Caz')] }] },
  places: { food: { ANKARA: [{ id: 'balik', name: 'Balık', items: [entry('p-fish', 'place')] }] } },
}

describe('taste matching', () => {
  const index = buildTagIndex(catalog)

  it('tags entries from catalogue shelves and event lines', () => {
    expect(tagsOf(entry('m-comedy', 'movie'), index)).toEqual(['movies:Komedi'])
    expect(tagsOf(entry('x', 'event', 'Konser · Rock'), index)).toEqual(['events:Konser', 'music:Rock'])
    expect(tagsOf(entry('p-fish', 'place'), index)).toEqual(['food:Balık'])
    expect(tagsOf({ ...entry('saved-1', 'movie'), ref: 'm-comedy' } as never, index)).toEqual(['movies:Komedi'])
  })

  it('puts what both like first and drops what one avoids', () => {
    const p = profileOf([
      t({ movies: ['Komedi', 'Dram'], music: ['Caz'] }),
      t({ movies: ['Komedi', 'Korku'], avoid: ['Korku'] }),
    ])!
    const list = [entry('m-horror', 'movie'), entry('m-drama', 'movie'), entry('e-jazz', 'event', 'Konser · Caz'), entry('m-comedy', 'movie')]
    expect(rank(list, p, index).map((e) => e.id)).toEqual(['m-comedy', 'm-drama', 'e-jazz'])
  })

  it('lists only what both picked as shared', () => {
    const p = profileOf([t({ movies: ['Komedi', 'Dram'], food: ['Balık'] }), t({ movies: ['Komedi'], food: ['Balık', 'Lokanta'] })])!
    expect(sharedLikes(p).map((r) => [r.question.id, r.labels])).toEqual([
      ['movies', ['Komedi']],
      ['food', ['Balık']],
    ])
  })

  it('falls back to one person, and to nothing', () => {
    expect(profileOf([t({ movies: ['Dram'] }), null])?.people).toBe(1)
    expect(profileOf([null, undefined])).toBeNull()
    expect(rank([entry('a', 'movie')], null, index).map((e) => e.id)).toEqual(['a'])
  })

  it('adds more from liked shelves', () => {
    const p = profileOf([t({ movies: ['Dram'], music: ['Caz'], food: ['Balık'] })])!
    expect(favouredPicks(catalog, 'ANKARA', p).map((e) => e.id)).toEqual(['m-drama', 'e-jazz', 'p-fish'])
  })
})
