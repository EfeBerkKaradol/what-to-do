import { useSyncExternalStore } from 'react'
import { emptyDoc, mergeDocs, normalizeDoc } from './merge'
import type { Doc, Item, Kind, Settings, TrendEntry, Win } from './types'

/** One cached copy per list, so a device never shows one account's list to another. */
const DOC_PREFIX = 'wtd.doc.v2.'
/** The single public list every visitor shared before accounts; folded into the first list signed into here. */
const LEGACY_DOC_KEY = 'wtd.doc.v1'
const SETTINGS_KEY = 'wtd.settings.v1'

export const DEFAULT_SETTINGS: Settings = {
  region: 'ANKARA',
}

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : fallback
  } catch {
    return fallback
  }
}

function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    /* private mode or a full disk: the session still works in memory */
  }
}

function forget(key: string) {
  try {
    localStorage.removeItem(key)
  } catch {
    /* nothing to do */
  }
}

interface State {
  doc: Doc
  settings: Settings
  /** The list the signed-in account works on; null when signed out. */
  listId: string | null
}

// Only the fields this version knows are taken over; an older build kept a GitHub token here.
// A stored city counts only if it was picked by hand: earlier builds wrote the old default
// (İstanbul) to storage on the first sync, without anyone choosing it.
const legacySettings = read<Partial<Settings> & { names?: [string, string]; me?: 0 | 1 }>(SETTINGS_KEY, {})
const { region, regionChosen, lastSync, deckSize } = legacySettings
const storedSettings: Partial<Settings> = JSON.parse(
  JSON.stringify({ lastSync, deckSize, ...(regionChosen ? { region, regionChosen } : {}) }),
)
let state: State = {
  doc: emptyDoc(),
  settings: {
    ...DEFAULT_SETTINGS,
    ...storedSettings,
  },
  listId: null,
}

/** The name this device used before accounts, offered when signing up. */
export function legacyName(): string {
  const { names, me } = legacySettings
  return (names?.[me ?? 0] ?? '').trim()
}

const listeners = new Set<() => void>()
const docListeners = new Set<() => void>()

function emit() {
  for (const l of listeners) l()
}

export function getState(): State {
  return state
}

export function useStore(): State {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb)
      return () => listeners.delete(cb)
    },
    getState,
  )
}

/** Fires only for local edits to the list, which is what should trigger a sync. */
export function onLocalChange(cb: () => void): () => void {
  docListeners.add(cb)
  return () => docListeners.delete(cb)
}

/** Replaces the document without counting as a local edit (used after a merge with the remote). */
export function replaceDoc(doc: Doc) {
  state = { ...state, doc }
  if (state.listId) write(DOC_PREFIX + state.listId, doc)
  emit()
}

function editDoc(next: Doc) {
  state = { ...state, doc: next }
  if (state.listId) write(DOC_PREFIX + state.listId, next)
  emit()
  for (const l of docListeners) l()
}

/**
 * Switches to another list (sign-in, a couple formed or ended, sign-out). Copies cached for
 * other lists are dropped: the server holds them, and a stale copy must not be merged back.
 */
export function setActiveList(listId: string | null) {
  if (listId === state.listId) return
  try {
    for (const key of Object.keys(localStorage)) {
      if (key.startsWith(DOC_PREFIX) && key !== DOC_PREFIX + listId) localStorage.removeItem(key)
    }
  } catch {
    /* storage unavailable */
  }
  if (!listId) {
    state = { ...state, listId: null, doc: emptyDoc() }
    emit()
    return
  }
  let doc = normalizeDoc(read<unknown>(DOC_PREFIX + listId, emptyDoc()))
  const legacy = read<unknown>(LEGACY_DOC_KEY, null)
  state = { ...state, listId, doc }
  if (legacy) {
    doc = mergeDocs(doc, normalizeDoc(legacy))
    forget(LEGACY_DOC_KEY)
    editDoc(doc)
  } else {
    write(DOC_PREFIX + listId, doc)
    emit()
  }
  for (const l of listListeners) l()
}

const listListeners = new Set<() => void>()

/** Fires when the active list changes, so the sync can start over with the new one. */
export function onListChange(cb: () => void): () => void {
  listListeners.add(cb)
  return () => listListeners.delete(cb)
}

export function updateSettings(patch: Partial<Settings>) {
  state = { ...state, settings: { ...state.settings, ...patch, ...(patch.region ? { regionChosen: true } : {}) } }
  write(SETTINGS_KEY, state.settings)
  emit()
}

const uid = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`

let author: string | undefined

/** The signed-in person's name, written next to what they add. */
export function setAuthor(name: string | undefined) {
  author = name
}

export function myName(): string | undefined {
  return author
}

export interface NewItem {
  kind: Kind
  title: string
  note?: string
  image?: string
  venue?: string
  city?: string
  url?: string
  meta?: string
  when?: string
  ref?: string
  query?: string
}

export function addItem(input: NewItem): Item {
  const now = Date.now()
  const item: Item = {
    ...input,
    title: input.title.trim(),
    id: uid(),
    source: 'saved',
    addedBy: myName(),
    createdAt: now,
    updatedAt: now,
  }
  editDoc({ ...state.doc, items: [item, ...state.doc.items] })
  return item
}

export function saveTrending(entry: TrendEntry): Item {
  const existing = state.doc.items.find((i) => i.ref === entry.id && !i.deleted)
  if (existing) return existing
  // The long description stays in the catalogue; the shared list has little room.
  const { id, about: _about, why: _why, whyUrl: _whyUrl, tags: _tags, months: _months, ...rest } = entry
  return addItem({ ...rest, ref: id })
}

export function patchItem(id: string, patch: Partial<Item>) {
  editDoc({
    ...state.doc,
    items: state.doc.items.map((i) => (i.id === id ? { ...i, ...patch, updatedAt: Date.now() } : i)),
  })
}

export function removeItem(id: string) {
  patchItem(id, { deleted: true })
}

export function recordWin(item: Item) {
  const win: Win = { id: uid(), title: item.title, kind: item.kind, at: Date.now() }
  editDoc({ ...state.doc, history: [win, ...state.doc.history].slice(0, 50) })
}

export function liveItems(doc: Doc): Item[] {
  return doc.items.filter((i) => !i.deleted)
}
