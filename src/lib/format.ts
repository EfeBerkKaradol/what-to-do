const dayTime = new Intl.DateTimeFormat('tr-TR', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
const dayOnly = new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'long' })
const longDay = new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' })
const timeOnly = new Intl.DateTimeFormat('tr-TR', { hour: '2-digit', minute: '2-digit' })

export function eventWhen(iso?: string): string {
  if (!iso) return ''
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? '' : dayTime.format(d)
}

export function stamp(at?: number | string): string {
  if (!at) return ''
  const d = new Date(at)
  if (Number.isNaN(d.getTime())) return ''
  const today = new Date()
  const sameDay = d.toDateString() === today.toDateString()
  return sameDay ? `bugün ${timeOnly.format(d)}` : dayOnly.format(d)
}

export function ago(at: number): string {
  const days = Math.floor((Date.now() - at) / 86400000)
  if (days <= 0) return 'Bugün'
  if (days === 1) return 'Dün'
  if (days < 7) return `${days} gün önce`
  return dayOnly.format(new Date(at))
}

/** "4 Aralık 2026" */
export function longDate(at: number | string): string {
  const d = new Date(at)
  return Number.isNaN(d.getTime()) ? '' : longDay.format(d)
}

/** "12 Mart" and how far off it is, from a YYYY-MM-DD birthday. */
export function birthdayLine(date: string | null | undefined, now = new Date()): string {
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return ''
  const [, m, d] = date.split('-').map(Number)
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  let next = new Date(today.getFullYear(), m - 1, d)
  if (next < today) next = new Date(today.getFullYear() + 1, m - 1, d)
  const days = Math.round((next.getTime() - today.getTime()) / 86400000)
  const day = dayOnly.format(new Date(2000, m - 1, d))
  if (days === 0) return `${day} · bugün doğum günü`
  if (days === 1) return `${day} · yarın`
  return `${day} · ${days} gün kaldı`
}
