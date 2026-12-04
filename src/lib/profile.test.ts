import { describe, expect, it } from 'vitest'
import { birthdayLine } from './format'
import { darkEnough, mix } from './theme'

describe('profile helpers', () => {
  it('counts the days to the next birthday', () => {
    const now = new Date(2026, 11, 4)
    expect(birthdayLine('1998-12-04', now)).toBe('4 Aralık · bugün doğum günü')
    expect(birthdayLine('1998-12-05', now)).toBe('5 Aralık · yarın')
    expect(birthdayLine('1998-03-12', now)).toBe('12 Mart · 98 gün kaldı')
    expect(birthdayLine(null, now)).toBe('')
  })

  it('keeps backgrounds dark enough for white text', () => {
    expect(darkEnough('#000000')).toBe('#000000')
    expect(darkEnough('#0a1428')).toBe('#0a1428')
    const light = darkEnough('#ffcc00')
    expect(light).not.toBe('#ffcc00')
    expect(parseInt(light.slice(1, 3), 16)).toBeLessThan(80)
    expect(mix('#000000', '#ffffff', 0.14)).toBe('#242424')
  })
})
