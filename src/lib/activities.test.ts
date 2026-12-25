import { existsSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import activities from '../../data/activities.json'
import { QUESTIONS } from './taste'
import { activityPicks, inSeason, mixKinds, notOver } from './trending'
import type { Catalog, Genre } from './types'

const groups = activities as Genre[]
const all = groups.flatMap((g) => g.items)

describe('hand-picked activities', () => {
  it('have unique ids, a picture that exists, a map search and known taste tags', () => {
    expect(new Set(all.map((e) => e.id)).size).toBe(all.length)
    const known = new Set(QUESTIONS.flatMap((q) => q.options.map((o) => `${q.id}:${o.id}`)))
    for (const e of all) {
      expect(existsSync(`public/${e.image}`), e.id).toBe(true)
      expect(e.query, e.id).toBeTruthy()
      for (const t of e.tags ?? []) expect(known.has(t), `${e.id}: ${t}`).toBe(true)
      // A claim about popularity always names its source.
      expect(Boolean(e.why), e.id).toBe(Boolean(e.whyUrl))
    }
  })

  it('leave out what the season does not allow', () => {
    const picks = activityPicks({ activities: groups } as Catalog, new Date(2026, 0, 15)).map((e) => e.id)
    expect(picks).toContain('activity:buz-pateni')
    expect(picks).not.toContain('activity:piknik')
    expect(inSeason({ id: 'x', kind: 'activity', title: 'x' })).toBe(true)
  })
})

describe('deck helpers', () => {
  it('take kinds in turn and keep the order within a kind', () => {
    const list = ['a1', 'a2', 'a3', 'm1'].map((id) => ({ id, kind: id[0] }))
    expect(mixKinds(list).map((i) => i.id)).toEqual(['a1', 'm1', 'a2', 'a3'])
  })

  it('drop events that are over', () => {
    const now = Date.parse('2026-12-25T10:00:00Z')
    expect(notOver({ when: '2026-12-24T18:00:00Z' }, now)).toBe(false)
    expect(notOver({ when: '2026-12-25T18:00:00Z' }, now)).toBe(true)
    expect(notOver({}, now)).toBe(true)
  })
})
