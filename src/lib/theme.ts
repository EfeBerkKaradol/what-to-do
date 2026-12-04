import { useSyncExternalStore } from 'react'

/**
 * The look someone picked: the background and the colour of the drifting pixel icons.
 * Kept on the profile so it follows the account, and in this browser so the first paint
 * already has it.
 */
export interface Theme {
  /** Background, #rrggbb. Always a dark tone so white text stays readable. */
  ground?: string
  /** Pixel icon colour, #rrggbb. */
  icon?: string
}

export const DEFAULT_GROUND = '#000000'
export const DEFAULT_ICON = '#e2e2e2'

export const GROUNDS: { color: string; label: string }[] = [
  { color: '#000000', label: 'Siyah' },
  { color: '#15171c', label: 'Grafit' },
  { color: '#0a1428', label: 'Lacivert' },
  { color: '#0d1f1a', label: 'Orman' },
  { color: '#1f0d16', label: 'Bordo' },
  { color: '#1a1029', label: 'Mor' },
  { color: '#211609', label: 'Kahve' },
  { color: '#2a1a14', label: 'Kiremit' },
]

export const ICON_COLORS: { color: string; label: string }[] = [
  { color: '#e2e2e2', label: 'Beyaz' },
  { color: '#ff6a7f', label: 'Pembe' },
  { color: '#ff9f5a', label: 'Turuncu' },
  { color: '#f5c451', label: 'Altın' },
  { color: '#7ad97a', label: 'Yeşil' },
  { color: '#5fd3c4', label: 'Turkuaz' },
  { color: '#6cb6ff', label: 'Mavi' },
  { color: '#b69cff', label: 'Lila' },
]

const KEY = 'wtd.theme'

const HEX = /^#[0-9a-f]{6}$/i

function rgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

function hex([r, g, b]: number[]): string {
  return '#' + [r, g, b].map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0')).join('')
}

/** a mixed with b; t = 0 gives a, t = 1 gives b. */
export function mix(a: string, b: string, t: number): string {
  const x = rgb(a)
  const y = rgb(b)
  return hex(x.map((v, i) => v + (y[i] - v) * t))
}

/** Relative luminance, 0 (black) to 1 (white). */
function luminance(color: string): number {
  const [r, g, b] = rgb(color).map((v) => {
    const s = v / 255
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** The darkest a background may be lightened to, so white and grey text keep their contrast. */
const MAX_GROUND_LUMINANCE = 0.03

/** A picked background, darkened until text on it reads well; the hue is kept. */
export function darkEnough(color: string): string {
  if (!HEX.test(color)) return DEFAULT_GROUND
  let c = color.toLowerCase()
  for (let i = 0; i < 40 && luminance(c) > MAX_GROUND_LUMINANCE; i++) c = mix(c, '#000000', 0.08)
  return c
}

export function clean(t: unknown): Theme {
  const v = (t ?? {}) as Theme
  return {
    ground: v.ground && HEX.test(v.ground) ? darkEnough(v.ground) : undefined,
    icon: v.icon && HEX.test(v.icon) ? v.icon.toLowerCase() : undefined,
  }
}

let current: Theme = load()
const listeners = new Set<() => void>()

function load(): Theme {
  try {
    return clean(JSON.parse(localStorage.getItem(KEY) ?? '{}'))
  } catch {
    return {}
  }
}

export function getTheme(): Theme {
  return current
}

export function useTheme(): Theme {
  return useSyncExternalStore((cb) => {
    listeners.add(cb)
    return () => listeners.delete(cb)
  }, getTheme)
}

/** Background, icon colour and the dimmed dot grid, resolved. */
export function colors(t: Theme = current) {
  const ground = t.ground ?? DEFAULT_GROUND
  return { ground, icon: t.icon ?? DEFAULT_ICON, dot: mix(ground, '#ffffff', 0.14) }
}

/** Paints the page with a theme: the surfaces are lighter steps of the chosen background. */
export function applyTheme(next: Theme) {
  current = clean(next)
  const { ground } = colors(current)
  const root = document.documentElement.style
  root.setProperty('--ground', ground)
  root.setProperty('--surface', mix(ground, '#ffffff', 0.067))
  root.setProperty('--hover', mix(ground, '#ffffff', 0.095))
  root.setProperty('--rule', mix(ground, '#ffffff', 0.1))
  root.setProperty('--raised', mix(ground, '#ffffff', 0.165))
  root.setProperty('--control', mix(ground, '#ffffff', 0.267))
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', ground)
  try {
    localStorage.setItem(KEY, JSON.stringify(current))
  } catch {
    /* private mode: the theme still applies for this visit */
  }
  for (const l of listeners) l()
}

export function sameTheme(a: Theme, b: Theme): boolean {
  return (a.ground ?? DEFAULT_GROUND) === (b.ground ?? DEFAULT_GROUND) && (a.icon ?? DEFAULT_ICON) === (b.icon ?? DEFAULT_ICON)
}
