import type { RealtimeChannel } from '@supabase/supabase-js'
import { fingerprint, mergeDocs, normalizeDoc } from './merge'
import { getState, onListChange, onLocalChange, replaceDoc, updateSettings } from './store'
import { supabase } from './supabase'
import type { Doc } from './types'

// Each account works on one list in the database: its own, or the couple's once paired.
// Row-level rules let a person read and write only that list.
const MAX_BYTES = 900_000
const TOMBSTONE_DAYS = 30

export type SyncStatus =
  | { state: 'off' }
  | { state: 'idle'; at?: number }
  | { state: 'syncing' }
  | { state: 'error'; message: string }

let status: SyncStatus = { state: 'off' }
const listeners = new Set<() => void>()

export function getSyncStatus(): SyncStatus {
  return status
}

export function subscribeSync(cb: () => void): () => void {
  listeners.add(cb)
  return () => listeners.delete(cb)
}

function setStatus(next: SyncStatus) {
  status = next
  for (const l of listeners) l()
}

class SyncError extends Error {}

/** Someone else wrote between our read and our write; read again and merge. */
class Conflict extends Error {}

interface Remote {
  doc: Doc
  version: number
}

async function pull(listId: string): Promise<Remote> {
  const { data, error } = await supabase!.from('lists').select('doc, version').eq('id', listId).maybeSingle()
  if (error) throw new SyncError('Liste okunamadı.')
  if (!data) throw new SyncError('Liste bulunamadı.')
  return { doc: normalizeDoc(data.doc), version: data.version as number }
}

async function push(listId: string, doc: Doc, version: number): Promise<void> {
  if (new Blob([JSON.stringify(doc)]).size > MAX_BYTES) {
    throw new SyncError('Liste doldu. Yapılanları ya da eski kayıtları silin.')
  }
  // Written only if nobody else wrote since we read it.
  const { data, error } = await supabase!
    .from('lists')
    .update({ doc, version: version + 1 })
    .eq('id', listId)
    .eq('version', version)
    .select('version')
  if (error) throw new SyncError('Liste kaydedilemedi.')
  if (!data?.length) throw new Conflict()
}

/** Deletes are kept as markers so they reach every device; after a month they are dropped. */
function compact(doc: Doc): Doc {
  const cutoff = Date.now() - TOMBSTONE_DAYS * 86400000
  return { ...doc, items: doc.items.filter((i) => !i.deleted || i.updatedAt > cutoff), history: doc.history.slice(0, 20) }
}

let running: Promise<void> | null = null
let queued = false

export function syncNow(): Promise<void> {
  if (running) {
    queued = true
    return running
  }
  running = run().finally(() => {
    running = null
    if (queued) {
      queued = false
      void syncNow()
    }
  })
  return running
}

async function run(): Promise<void> {
  const listId = getState().listId
  if (!supabase || !listId) {
    setStatus({ state: 'off' })
    return
  }
  setStatus({ state: 'syncing' })
  try {
    for (let attempt = 0; ; attempt++) {
      const remote = await pull(listId)
      // Signed out or switched lists while reading: the next run picks up the new one.
      if (getState().listId !== listId) return
      const merged = compact(mergeDocs(getState().doc, remote.doc))
      if (fingerprint(merged) !== fingerprint(getState().doc)) replaceDoc(merged)
      if (fingerprint(merged) === fingerprint(remote.doc)) break
      try {
        await push(listId, merged, remote.version)
        break
      } catch (err) {
        if (!(err instanceof Conflict) || attempt >= 4) throw err
      }
    }
    const at = Date.now()
    updateSettings({ lastSync: at })
    setStatus({ state: 'idle', at })
  } catch (err) {
    setStatus({
      state: 'error',
      message: err instanceof SyncError ? err.message : 'Bağlantı kurulamadı. Değişiklikler bu cihazda duruyor.',
    })
  }
}

// The partner's edits arrive as soon as they are saved.
let channel: RealtimeChannel | null = null
let channelFor: string | null = null

function watchList() {
  const listId = getState().listId
  if (!supabase || channelFor === listId) return
  if (channel) void supabase.removeChannel(channel)
  channel = null
  channelFor = listId
  if (!listId) return
  channel = supabase
    .channel(`list:${listId}`)
    .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'lists', filter: `id=eq.${listId}` }, () => void syncNow())
    .subscribe()
}

let started = false

/** Sync on start, when the tab comes back, and shortly after each local edit. */
export function startAutoSync() {
  if (started) return
  started = true
  onListChange(() => {
    watchList()
    void syncNow()
  })
  let timer: ReturnType<typeof setTimeout> | undefined
  onLocalChange(() => {
    clearTimeout(timer)
    timer = setTimeout(() => void syncNow(), 1200)
  })
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') void syncNow()
  })
  watchList()
  void syncNow()
}
