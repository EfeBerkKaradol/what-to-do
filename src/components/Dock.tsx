import { coupleTitle, useAccount } from '../lib/account'
import { Avatar } from './Avatar'
import { openSurprise } from './Surprise'
import { IconCompass, IconHome, IconList, IconPhotos, IconSettings, IconToday } from './Icons'

export type Route = 'home' | 'explore' | 'list' | 'done' | 'settings' | 'play' | 'detail'

/** The detail page is opened from a card; its address carries the entry's id after this prefix. */
export const DETAIL_PREFIX = '#/detay/'

export const detailHref = (id: string) => DETAIL_PREFIX + encodeURIComponent(id)

export const ROUTES: Record<Exclude<Route, 'detail'>, string> = {
  home: '#/',
  explore: '#/kesfet',
  list: '#/listem',
  done: '#/yapilanlar',
  settings: '#/ayarlar',
  play: '#/karar',
}

/** Addresses the site used before; saved links and home-screen icons still open the right page. */
export const OLD_ROUTES: Record<string, Route> = {
  '#/kaydettiklerim': 'explore',
  '#/eklediklerim': 'list',
}

// The page a detail page was opened from, for its way back.
let last: 'explore' | 'list' | 'done' = 'explore'
export function rememberPage(route: Route) {
  if (route === 'explore' || route === 'list' || route === 'done') last = route
}
export const lastPage = () => ({ href: ROUTES[last], label: { explore: 'Keşfet', list: 'Listem', done: 'Anılar' }[last] })

/**
 * The navigator. On the welcome screen it sits in the middle and carries the title and the
 * one big button; on every other page it is a bar, at the bottom of a phone where the thumb
 * is and at the top of a wide screen. Every icon has its name under it.
 */
export function Dock({ route }: { route: Route }) {
  const account = useAccount()
  const me = account.status === 'signedIn' ? account.me : null
  const paired = Boolean(me?.couple)

  if (route === 'home') {
    const pair = coupleTitle(me)
    return (
      <nav className="dock dock--center" aria-label="Ana menü">
        <a className="dock__gear" href={ROUTES.settings} aria-label="Ayarlar"><IconSettings /></a>
        <span className="dock__titles">
          <h1>Etkinlik Fikrim</h1>
          {pair && (
            <span className="dock__pair">
              {me?.couple?.photo && <Avatar path={me.couple.photo} bucket="memories" name={pair} size={22} />}
              {pair}
            </span>
          )}
        </span>
        <a className="btn btn--primary btn--big dock__go" href={ROUTES.play}>Bugün ne yapalım?</a>
        <div className="dock__items">
          <DockLink to="explore" label="Keşfet" route={route}><IconCompass /></DockLink>
          <DockLink to="list" label="Listem" route={route}><IconList /></DockLink>
          {paired && <DockLink to="done" label="Anılar" route={route}><IconPhotos /></DockLink>}
          <button className="dock__item" onClick={openSurprise}>
            <span className="dock__tile dock__tile--star" aria-hidden>✦</span>
            <span className="dock__label">Şaşırt beni</span>
          </button>
        </div>
      </nav>
    )
  }

  return (
    <nav className="dock dock--bar" aria-label="Ana menü">
      <div className="dock__items">
        <DockLink to="home" label="Ana sayfa" route={route}><IconHome /></DockLink>
        <DockLink to="explore" label="Keşfet" route={route}><IconCompass /></DockLink>
        <DockLink to="play" label="Karar ver" route={route}><IconToday /></DockLink>
        <DockLink to="list" label="Listem" route={route}><IconList /></DockLink>
        {paired && <DockLink to="done" label="Anılar" route={route}><IconPhotos /></DockLink>}
        <DockLink to="settings" label="Ayarlar" route={route}><IconSettings /></DockLink>
      </div>
    </nav>
  )
}

function DockLink({ to, label, route, children }: { to: Exclude<Route, 'detail'>; label: string; route: Route; children: React.ReactNode }) {
  const here = route === to || (route === 'detail' && lastPage().href === ROUTES[to])
  return (
    <a className={`dock__item${to === 'play' ? ' dock__item--play' : ''}`} href={ROUTES[to]} aria-current={here ? 'page' : undefined}>
      <span className="dock__tile">{children}</span>
      <span className="dock__label">{label}</span>
    </a>
  )
}
