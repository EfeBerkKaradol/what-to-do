import { useMemo } from 'react'
import { useAccount } from './account'
import { buildTagIndex, profileOf, type Profile, type TagIndex, type Tastes } from './taste'
import type { Catalog } from './types'

export interface TasteView {
  mine: Tastes | null
  partner: Tastes | null
  partnerName: string | null
  /** Both people's answers when both took the test, otherwise whoever did; null if nobody. */
  profile: Profile | null
  index: TagIndex
}

export function useTaste(catalog: Catalog | null): TasteView {
  const account = useAccount()
  const me = account.status === 'signedIn' ? account.me : null
  const mine = me?.tastes ?? null
  const partner = me?.couple?.partner.tastes ?? null
  const partnerName = me?.couple?.partner.name || null
  const profile = useMemo(() => profileOf(me?.couple ? [mine, partner] : [mine]), [mine, partner, me?.couple])
  const index = useMemo(() => buildTagIndex(catalog), [catalog])
  return { mine, partner, partnerName, profile, index }
}
