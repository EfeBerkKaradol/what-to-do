import type { SVGProps } from 'react'

const base: SVGProps<SVGSVGElement> = {
  width: 18,
  height: 18,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.5,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': true,
}

export const IconToday = () => (
  <svg {...base}><rect x="7" y="3.5" width="11" height="15" rx="2.5" /><path d="M5 7.5v11A2.5 2.5 0 0 0 7.5 21H14" /></svg>
)
export const IconList = () => (
  <svg {...base}><path d="M8 6.5h12M8 12h12M8 17.5h12" /><path d="M4 6.5h.01M4 12h.01M4 17.5h.01" /></svg>
)
export const IconSettings = () => (
  <svg {...base}><path d="M4 7h9M17 7h3M4 17h3M11 17h9" /><circle cx="15" cy="7" r="2" /><circle cx="9" cy="17" r="2" /></svg>
)
export const IconClose = () => (
  <svg {...base}><path d="M6 6l12 12M18 6L6 18" /></svg>
)
export const IconUndo = () => (
  <svg {...base}><path d="M8 5L4 9l4 4" /><path d="M4 9h10a6 6 0 0 1 0 12h-3" /></svg>
)
export const IconOut = () => (
  <svg {...base} width={14} height={14}><path d="M8 6h10v10" /><path d="M18 6L6 18" /></svg>
)
export const IconPlus = () => (
  <svg {...base} width={16} height={16}><path d="M12 5v14M5 12h14" /></svg>
)
export const IconChevron = ({ open }: { open: boolean }) => (
  <svg {...base} width={16} height={16} style={{ transform: open ? 'rotate(180deg)' : undefined }}><path d="M6 9l6 6 6-6" /></svg>
)

export const IconPen = () => (
  <svg {...base}><path d="M4 20h4L19 9a2.1 2.1 0 0 0-3-3L5 17z" /><path d="M14.5 7.5l3 3" /></svg>
)
export const IconHeart = ({ filled = false }: { filled?: boolean }) => (
  <svg {...base} fill={filled ? 'currentColor' : 'none'}>
    <path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" />
  </svg>
)
export const IconHome = () => (
  <svg {...base}><path d="M4 11l8-6.5 8 6.5" /><path d="M6.5 10v9h11v-9" /></svg>
)
export const IconBack = () => (
  <svg {...base}><path d="M14 6l-6 6 6 6" /></svg>
)
export const IconPlay = () => (
  <svg {...base} width={20} height={20} fill="currentColor" stroke="none"><path d="M8 5.5v13l11-6.5z" /></svg>
)
export const IconPhotos = () => (
  <svg {...base}><rect x="3.5" y="5" width="17" height="14" rx="2.5" /><path d="M3.5 16l4.5-4.5 4 4 2.5-2.5 6 6" /><circle cx="15.5" cy="9.5" r="1.5" /></svg>
)
export const IconCompass = () => (
  <svg {...base}><circle cx="12" cy="12" r="8.5" /><path d="M15.5 8.5l-2 5-5 2 2-5z" /></svg>
)
