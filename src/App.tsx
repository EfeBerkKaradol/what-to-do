import { useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { DETAIL_PREFIX, Dock, OLD_ROUTES, rememberPage, ROUTES, type Route } from './components/Dock'
import { InviteBanner } from './components/InviteBanner'
import { PixelField } from './components/PixelField'
import { Surprise } from './components/Surprise'
import { startAccount, useAccount } from './lib/account'
import { getSyncStatus, startAutoSync, subscribeSync } from './lib/sync'
import { liveItems, useStore } from './lib/store'
import { loadTrending, notOver } from './lib/trending'
import type { Item, Trending } from './lib/types'
import { AuthScreen, SetupNotice } from './screens/AuthScreen'
import { DetailScreen } from './screens/DetailScreen'
import { DoneScreen } from './screens/DoneScreen'
import { ExploreScreen } from './screens/ExploreScreen'
import { ListScreen } from './screens/ListScreen'
import { Session } from './screens/Session'
import { SettingsScreen } from './screens/SettingsScreen'

interface Place {
  route: Route
  /** Entry id, on the detail page. */
  id?: string
}

function placeFromHash(): Place {
  const hash = window.location.hash
  if (hash.startsWith(DETAIL_PREFIX)) {
    try {
      return { route: 'detail', id: decodeURIComponent(hash.slice(DETAIL_PREFIX.length)) }
    } catch {
      return { route: 'explore' }
    }
  }
  const hit = (Object.keys(ROUTES) as (keyof typeof ROUTES)[]).find((r) => ROUTES[r] === hash)
  return { route: hit ?? OLD_ROUTES[hash] ?? 'home' }
}

export type TrendingState = { status: 'loading' } | { status: 'error' } | { status: 'ready'; data: Trending }

export function useSyncStatus() {
  return useSyncExternalStore(subscribeSync, getSyncStatus)
}

export default function App() {
  const account = useAccount()

  useEffect(() => startAccount(), [])

  if (account.status === 'signedIn') return <Site />
  return (
    <>
      <PixelField active />
      {account.status === 'unconfigured' && <SetupNotice />}
      {account.status === 'signedOut' && <AuthScreen />}
      {account.status === 'recovery' && <AuthScreen recovery />}
    </>
  )
}

function Site() {
  const { doc, settings } = useStore()
  const [place, setPlace] = useState<Place>(placeFromHash)
  const route = place.route
  // The deciding game has its own address, so the phone's back gesture leaves it.
  const playing = route === 'play'
  rememberPage(route)
  const [trending, setTrending] = useState<TrendingState>({ status: 'loading' })

  useEffect(() => {
    const onHash = () => setPlace(placeFromHash())
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  useEffect(() => {
    startAutoSync()
    let alive = true
    loadTrending()
      .then((data) => alive && setTrending({ status: 'ready', data }))
      .catch(() => alive && setTrending({ status: 'error' }))
    return () => {
      alive = false
    }
  }, [])

  // What the couple added or liked and has not done yet; the deck is built from these first.
  const mine: Item[] = useMemo(() => liveItems(doc).filter((i) => !i.doneAt && notOver(i)), [doc])

  return (
    <>
      <PixelField active={route === 'home'} />
      {!playing && <Dock route={route} />}
      {route !== 'settings' && !playing && <InviteBanner />}
      {route !== 'home' && !playing && (
        <main className="canvas" key={route + (place.id ?? '')}>
          {route === 'list' && <ListScreen />}
          {route === 'explore' && <ExploreScreen trending={trending} />}
          {route === 'done' && <DoneScreen />}
          {route === 'settings' && <SettingsScreen trending={trending} />}
          {route === 'detail' && place.id && <DetailScreen id={place.id} trending={trending} />}
        </main>
      )}
      {playing && (
        <Session
          mine={mine}
          trending={trending.status === 'ready' ? trending.data : null}
          region={settings.region}
          onClose={() => window.location.replace(ROUTES.home)}
        />
      )}
      <Surprise trending={trending.status === 'ready' ? trending.data : null} region={settings.region} />
    </>
  )
}
