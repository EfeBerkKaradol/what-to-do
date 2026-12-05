import { coupleTitle, useAccount } from '../lib/account'
import { Avatar } from './Avatar'
import { openSurprise } from './Surprise'
import { IconHeart, IconHome, IconPen, IconPhotos, IconSettings, IconToday } from './Icons'

export type Route = 'home' | 'added' | 'liked' | 'done' | 'settings' | 'detail'

/** The detail page is opened from a card; its address carries the entry's id after this prefix. */
export const DETAIL_PREFIX = '#/detay/'

export const detailHref = (id: string) => DETAIL_PREFIX + encodeURIComponent(id)

export const ROUTES: Record<Exclude<Route, 'detail'>, string> = {
  home: '#/',
  added: '#/eklediklerim',
  liked: '#/kaydettiklerim',
  done: '#/yapilanlar',
  settings: '#/ayarlar',
}

/**
 * The navigator. On the welcome screen it sits in the middle and carries the title;
 * on every other page the same bar rides at the top.
 */
export function Dock({ route, onPlay }: { route: Route; onPlay: () => void }) {
  const home = route === 'home'
  const account = useAccount()
  const me = account.status === 'signedIn' ? account.me : null
  const pair = coupleTitle(me)
  return (
    <nav className={`dock dock--${home ? 'center' : 'top'}${me?.couple ? ' dock--four' : ''}`} aria-label="Ne Yapsak">
      <a className="dock__brand" href={ROUTES.home} aria-label={home ? undefined : 'Ne Yapsak, ana ekran'}>
        {home ? (
          <span className="dock__titles">
            <h1>Ne Yapsak</h1>
            {pair && (
              <span className="dock__pair">
                {me?.couple?.photo && <Avatar path={me.couple.photo} bucket="memories" name={pair} size={22} />}
                {pair}
              </span>
            )}
          </span>
        ) : (
          <>
            <span className="dock__home"><IconHome /></span>
            <span className="dock__name">Ne Yapsak</span>
          </>
        )}
      </a>

      <div className="dock__items">
        <a className="dock__item" href={ROUTES.added} aria-current={route === 'added' ? 'page' : undefined}>
          <span className="dock__tile"><IconPen /></span>
          <span className="dock__label">Eklediklerim</span>
        </a>
        <a className="dock__item" href={ROUTES.liked} aria-current={route === 'liked' || route === 'detail' ? 'page' : undefined}>
          <span className="dock__tile"><IconHeart /></span>
          <span className="dock__label">Kaydettiklerim</span>
        </a>
        {me?.couple && (
          <a className="dock__item" href={ROUTES.done} aria-current={route === 'done' ? 'page' : undefined}>
            <span className="dock__tile"><IconPhotos /></span>
            <span className="dock__label">Yapılanlar</span>
          </a>
        )}
        <button className="dock__item dock__item--play" onClick={onPlay}>
          <span className="dock__tile"><IconToday /></span>
          <span className="dock__label">Ne Yapsak</span>
        </button>
        <span className="dock__sep" aria-hidden />
        <a
          className="dock__item dock__item--small"
          href={ROUTES.settings}
          aria-label="Ayarlar"
          aria-current={route === 'settings' ? 'page' : undefined}
        >
          <span className="dock__tile"><IconSettings /></span>
          <span className="dock__label">Ayarlar</span>
        </a>
      </div>
      {home && (
        <button className="dock__surprise" onClick={openSurprise}>
          <span aria-hidden>✦</span> Şaşırt beni
        </button>
      )}
    </nav>
  )
}
