import { useState } from 'react'
import { respond, useAccount } from '../lib/account'
import { ROUTES } from './Dock'

/** An invitation waiting for an answer, on every page until it gets one. */
export function InviteBanner() {
  const account = useAccount()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const me = account.status === 'signedIn' ? account.me : null
  const inv = me && !me.couple ? me.incoming[0] : undefined
  if (!inv) return null

  const answer = async (accept: boolean) => {
    setBusy(true)
    setError('')
    try {
      await respond(inv.id, accept)
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <aside className="notice" role="status" aria-live="polite">
      <p className="notice__text">
        <b>{inv.name || 'Biri'}</b> seni eşleşmeye davet etti.
        {me!.incoming.length > 1 && <> <a href={ROUTES.settings}>{me!.incoming.length - 1} davet daha</a></>}
        {error && <span className="notice__bad">{error}</span>}
      </p>
      <span className="notice__acts">
        <button className="btn btn--primary btn--small" disabled={busy} onClick={() => void answer(true)}>Kabul et</button>
        <button className="btn btn--text btn--small" disabled={busy} onClick={() => void answer(false)}>Reddet</button>
      </span>
    </aside>
  )
}
