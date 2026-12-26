import { useSyncExternalStore } from 'react'
import type { RealtimeChannel } from '@supabase/supabase-js'
import { setActiveList, setAuthor } from './store'
import { isNative, SITE_URL } from './platform'
import { supabase } from './supabase'
import type { Tastes } from './taste'
import { applyTheme, getTheme, sameTheme, setPartnerTheme, type Theme } from './theme'
import { MediaError, newId, shrinkImage } from './media'

export interface Person {
  id: string
  name: string
  /** Six characters, shared with someone to be invited. */
  code: string
  /** Taste-test answers; null until the test is taken. */
  tastes?: Tastes | null
  /** Profile photo, a path in the private "avatars" bucket. */
  avatar?: string | null
  /** YYYY-MM-DD */
  birthday?: string | null
  /** Only on the partner: their look, for their half of the screen. */
  theme?: Theme | null
}

export interface Invite {
  id: string
  at: string
  name: string
  code: string
}

export interface Me extends Person {
  /** The list this account reads and writes: the couple's once paired, otherwise its own. */
  listId: string
  couple: {
    id: string
    since: string
    /** What they call themselves; empty means "A & B". */
    name?: string | null
    /** The couple's photo, a path in the "memories" bucket. */
    photo?: string | null
    partner: Person
  } | null
  theme?: Theme | null
  incoming: Invite[]
  outgoing: Invite[]
}

export type Account =
  | { status: 'unconfigured' }
  | { status: 'loading' }
  | { status: 'signedOut' }
  /** Opened from a password-reset e-mail; a new password is needed before anything else. */
  | { status: 'recovery' }
  | { status: 'signedIn'; userId: string; email: string; me: Me | null; error?: string }

let account: Account = supabase ? { status: 'loading' } : { status: 'unconfigured' }
const listeners = new Set<() => void>()

function set(next: Account) {
  account = next
  for (const l of listeners) l()
}

export function getAccount(): Account {
  return account
}

export function useAccount(): Account {
  return useSyncExternalStore((cb) => {
    listeners.add(cb)
    return () => listeners.delete(cb)
  }, getAccount)
}

export function currentMe(): Me | null {
  return account.status === 'signedIn' ? account.me : null
}

// Supabase answers in English; the few messages a person can actually run into, in Turkish.
export function explain(err: unknown): string {
  const msg = (err as { message?: string })?.message ?? ''
  const rules: [RegExp, string][] = [
    [/invalid login credentials/i, 'E-posta ya da şifre yanlış.'],
    [/already registered|already been registered|user already exists/i, 'Bu e-postayla bir hesap var. Giriş yapın.'],
    [/password should be at least|password.*(short|length)/i, 'Şifre en az 6 karakter olmalı.'],
    [/email not confirmed/i, 'E-posta adresiniz henüz onaylanmadı. Gelen kutunuzdaki bağlantıya tıklayın.'],
    [/unable to validate email|invalid email|email address .* is invalid/i, 'Geçerli bir e-posta adresi yazın.'],
    [/token has expired|otp.*(expired|invalid)|invalid.*otp/i, 'Kod yanlış ya da süresi dolmuş. Maildeki son kodu yazın ya da yeni kod isteyin.'],
    [/rate limit|too many|security purposes/i, 'Çok fazla deneme oldu. Biraz bekleyip yeniden deneyin.'],
    [/should be different from the old/i, 'Yeni şifre eskisinden farklı olmalı.'],
    [/failed to fetch|network/i, 'Bağlantı kurulamadı. İnternet bağlantınızı kontrol edin.'],
  ]
  for (const [re, text] of rules) if (re.test(msg)) return text
  // Messages raised by our own database functions are already written for people.
  if (/[çğıöşüÇĞİÖŞÜ]/.test(msg)) return msg
  return 'Bir şeyler ters gitti. Yeniden deneyin.'
}

function need() {
  if (!supabase) throw new Error('Supabase ayarlanmadı.')
  return supabase
}

// Session --------------------------------------------------------------------------------

let started = false

export function startAccount() {
  if (started || !supabase) return
  started = true
  const sb = supabase
  sb.auth.onAuthStateChange((event, session) => {
    // Calling back into Supabase from inside this callback can deadlock; step out first.
    setTimeout(() => {
      if (event === 'PASSWORD_RECOVERY') {
        set({ status: 'recovery' })
        return
      }
      if (!session) {
        unwatch()
        themeOnServer = undefined
        setPartnerTheme(null)
        setActiveList(null)
        setAuthor(undefined)
        set({ status: 'signedOut' })
        return
      }
      if (account.status === 'recovery' && event !== 'USER_UPDATED') return
      const sameUser = account.status === 'signedIn' && account.userId === session.user.id
      if (!sameUser) {
        set({ status: 'signedIn', userId: session.user.id, email: session.user.email ?? '', me: null })
        void refreshMe()
      } else if (event === 'USER_UPDATED' && account.status === 'signedIn') {
        set({ ...account, email: session.user.email ?? account.email })
      }
    }, 0)
  })
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') void refreshMe()
  })
  // A safety net for when the live channel drops quietly.
  setInterval(() => {
    if (document.visibilityState === 'visible') void refreshMe()
  }, 60_000)
}

let refreshing: Promise<void> | null = null

export function refreshMe(): Promise<void> {
  if (!supabase || account.status !== 'signedIn') return Promise.resolve()
  if (refreshing) return refreshing
  const sb = supabase
  refreshing = (async () => {
    const { data, error } = await sb.rpc('my_state')
    const current = account
    if (current.status !== 'signedIn') return
    if (error || !data) {
      set({ ...current, error: error ? explain(error) : 'Profil bulunamadı.' })
      return
    }
    const me = data as Me
    set({ ...current, me, error: undefined })
    setAuthor(me.name.trim() || undefined)
    setActiveList(me.listId)
    // The account's look wins over this browser's; an account without one keeps what is here.
    adoptAccountTheme(me.theme ?? null)
    setPartnerTheme(me.couple ? { theme: me.couple.partner.theme ?? null, meLeft: me.id < me.couple.partner.id } : null)
    watch(me.id, me.couple?.partner.id ?? null, me.couple?.id ?? null)
  })().finally(() => {
    refreshing = null
  })
  return refreshing
}

// Live updates: an invitation arrives, is answered or withdrawn, or the couple changes.
let channel: RealtimeChannel | null = null
let channelFor: string | null = null

function watch(userId: string, partnerId: string | null, coupleId: string | null) {
  const key = `${userId}/${partnerId ?? ''}/${coupleId ?? ''}`
  if (!supabase || channelFor === key) return
  unwatch()
  channelFor = key
  const again = () => void refreshMe()
  let ch = supabase
    .channel(`me:${key}`)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'invitations', filter: `to_user=eq.${userId}` }, again)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'invitations', filter: `from_user=eq.${userId}` }, again)
    .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'profiles', filter: `id=eq.${userId}` }, again)
  // The partner retaking the taste test changes what the couple is offered.
  if (partnerId) ch = ch.on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'profiles', filter: `id=eq.${partnerId}` }, again)
  // The partner renaming the couple or changing its photo.
  if (coupleId) ch = ch.on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'couples', filter: `id=eq.${coupleId}` }, again)
  channel = ch.subscribe()
}

function unwatch() {
  if (channel && supabase) void supabase.removeChannel(channel)
  channel = null
  channelFor = null
}

// Actions --------------------------------------------------------------------------------

export async function signIn(email: string, password: string) {
  const { error } = await need().auth.signInWithPassword({ email: email.trim(), password })
  if (error) throw new Error(explain(error))
}

/** Returns false when the project asks new users to confirm their address first. */
export async function signUp(name: string, email: string, password: string): Promise<boolean> {
  const { data, error } = await need().auth.signUp({
    email: email.trim(),
    password,
    options: { data: { name: name.trim().slice(0, 40) }, emailRedirectTo: siteUrl() },
  })
  if (error) throw new Error(explain(error))
  // With confirmations on, an address that already has an account comes back without identities.
  if (data.user && data.user.identities?.length === 0) throw new Error('Bu e-postayla bir hesap var. Giriş yapın.')
  return Boolean(data.session)
}

export async function sendReset(email: string) {
  const { error } = await need().auth.resetPasswordForEmail(email.trim(), { redirectTo: siteUrl() })
  if (error) throw new Error(explain(error))
}

/**
 * Checks the code from the reset e-mail; a right one opens the "new password" screen. A code
 * works wherever it is typed, while a link only works in the browser that asked for it.
 */
export async function checkResetCode(email: string, code: string) {
  const { error } = await need().auth.verifyOtp({ email: email.trim(), token: code.replace(/\D/g, ''), type: 'recovery' })
  if (error) throw new Error(explain(error))
}

export async function setNewPassword(password: string) {
  const sb = need()
  const { data, error } = await sb.auth.updateUser({ password })
  if (error) throw new Error(explain(error))
  if (data.user) {
    set({ status: 'signedIn', userId: data.user.id, email: data.user.email ?? '', me: null })
    void refreshMe()
  }
}

export async function signOut() {
  await need().auth.signOut()
}

export async function rename(name: string) {
  const me = currentMe()
  if (!me) return
  const clean = name.trim().slice(0, 40)
  const { error } = await need().from('profiles').update({ name: clean }).eq('id', me.id)
  if (error) throw new Error(explain(error))
  if (account.status === 'signedIn' && account.me) set({ ...account, me: { ...account.me, name: clean } })
  setAuthor(clean || undefined)
}

export async function saveTastes(tastes: Tastes) {
  const me = currentMe()
  if (!me) return
  const { error } = await need().from('profiles').update({ tastes }).eq('id', me.id)
  if (error) throw new Error(explain(error))
  if (account.status === 'signedIn' && account.me) set({ ...account, me: { ...account.me, tastes } })
}

function patchMe(patch: Partial<Me>) {
  if (account.status === 'signedIn' && account.me) set({ ...account, me: { ...account.me, ...patch } })
}

export async function setBirthday(date: string | null) {
  const me = currentMe()
  if (!me) return
  const value = date && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : null
  if (value && (value < '1900-01-01' || value > new Date().toISOString().slice(0, 10))) throw new Error('Geçerli bir doğum tarihi seçin.')
  const { error } = await need().from('profiles').update({ birthday: value }).eq('id', me.id)
  if (error) throw new Error(explain(error))
  patchMe({ birthday: value })
}

// The account's look, as last read from or written to the server. A colour picked here
// is applied at once and written a moment later; until that write is done, a refresh that
// still carries the old colour must not put it back.
let themeOnServer: Theme | null | undefined
let themeTimer = 0
let themeWriting = 0

/** Takes the account's look when it changed on the server (first sign-in here, another device). */
function adoptAccountTheme(theme: Theme | null) {
  if (themeTimer || themeWriting) return
  const changed = themeOnServer === undefined || !sameTheme(theme ?? {}, themeOnServer ?? {})
  themeOnServer = theme
  // An account without a saved look keeps what this browser has.
  if (changed && theme && !sameTheme(theme, getTheme())) applyTheme(theme)
}

/** Applies at once; the account is written a moment later, so dragging a colour picker is one save. */
export function saveTheme(theme: Theme): Promise<void> {
  applyTheme(theme)
  const me = currentMe()
  if (!me) return Promise.resolve()
  window.clearTimeout(themeTimer)
  return new Promise((resolve, reject) => {
    themeTimer = window.setTimeout(async () => {
      themeTimer = 0
      themeWriting += 1
      const saved = getTheme()
      try {
        const { error } = await need().from('profiles').update({ theme: saved }).eq('id', me.id)
        if (error) return reject(new Error(explain(error)))
        themeOnServer = saved
        patchMe({ theme: saved })
        resolve()
      } finally {
        themeWriting -= 1
      }
    }, 500)
  })
}

/** Uploads a photo and swaps it in; the previous file is removed once the new one is saved. */
async function replacePhoto(
  bucket: string,
  folder: string,
  file: File | null,
  edge: number,
  old: string | null | undefined,
  save: (path: string | null) => PromiseLike<{ error: unknown }>,
) {
  const sb = need()
  let path: string | null = null
  if (file) {
    let img
    try {
      img = await shrinkImage(file, edge)
    } catch (err) {
      throw new Error(err instanceof MediaError ? err.message : 'Fotoğraf okunamadı.')
    }
    path = `${folder}/${newId()}.${img.ext}`
    const up = await sb.storage.from(bucket).upload(path, img.blob, { contentType: img.type, upsert: false })
    if (up.error) throw new Error(/size|large/i.test(up.error.message) ? 'Fotoğraf çok büyük.' : explain(up.error))
  }
  const { error } = await save(path)
  if (error) {
    if (path) await sb.storage.from(bucket).remove([path])
    throw new Error(explain(error))
  }
  if (old) await sb.storage.from(bucket).remove([old])
  await refreshMe()
}

export async function setAvatar(file: File | null) {
  const me = currentMe()
  if (!me) return
  await replacePhoto('avatars', me.id, file, 640, me.avatar, (path) => need().from('profiles').update({ avatar_path: path }).eq('id', me.id))
}

export async function setCouplePhoto(file: File | null) {
  const couple = currentMe()?.couple
  if (!couple) return
  await replacePhoto('memories', `${couple.id}/cover`, file, 1600, couple.photo, (path) =>
    need().from('couples').update({ photo_path: path }).eq('id', couple.id),
  )
}

export async function renameCouple(name: string) {
  const me = currentMe()
  if (!me?.couple) return
  const clean = name.trim().slice(0, 40) || null
  const { error } = await need().from('couples').update({ name: clean }).eq('id', me.couple.id)
  if (error) throw new Error(explain(error))
  patchMe({ couple: { ...me.couple, name: clean } })
}

/** "Efe & Ayşe", or the name they gave themselves. */
export function coupleTitle(me: Me | null): string {
  if (!me?.couple) return ''
  return me.couple.name?.trim() || [me.name, me.couple.partner.name].filter(Boolean).join(' & ')
}

/** Invites by code and asks the server to e-mail them; the invitation stands even if the e-mail does not go. */
export async function invite(code: string): Promise<{ emailed: boolean }> {
  const sb = need()
  const { data, error } = await sb.rpc('invite', { target_code: code })
  if (error) throw new Error(explain(error))
  void refreshMe()
  try {
    const res = await sb.functions.invoke('invite-email', { body: { invitation: data } })
    return { emailed: Boolean((res.data as { sent?: boolean } | null)?.sent) }
  } catch {
    return { emailed: false }
  }
}

export async function respond(invitationId: string, accept: boolean) {
  const { error } = await need().rpc('respond_invitation', { invitation_id: invitationId, accept })
  if (error) throw new Error(explain(error))
  await refreshMe()
}

export async function cancelInvite(invitationId: string) {
  const { error } = await need().rpc('cancel_invitation', { invitation_id: invitationId })
  if (error) throw new Error(explain(error))
  await refreshMe()
}

export async function leaveCouple() {
  const { error } = await need().rpc('leave_couple')
  if (error) throw new Error(explain(error))
  await refreshMe()
}

/**
 * Deletes the account and everything that is only this person's. Files go through the
 * storage API first, while this account may still reach them; the rest goes in the database.
 */
export async function deleteAccount() {
  const sb = need()
  const me = currentMe()
  if (!me) return
  // Asked first, so that nothing is removed when the database cannot finish the job.
  const ready = await sb.rpc('can_delete_account')
  if (ready.error) throw new Error('Hesap silme şu an kullanılamıyor. Daha sonra yeniden deneyin.')
  if (me.couple) await removeFolder('memories', me.couple.id)
  await removeFolder('avatars', me.id)
  const { error } = await sb.rpc('delete_my_account')
  if (error) throw new Error(explain(error))
  await sb.auth.signOut({ scope: 'local' })
}

/** Empties a folder in a private bucket, sub-folders included. */
async function removeFolder(bucket: string, folder: string): Promise<void> {
  const store = need().storage.from(bucket)
  for (;;) {
    const { data, error } = await store.list(folder, { limit: 100 })
    if (error) throw new Error(explain(error))
    if (!data?.length) return
    // Folders come back without an id.
    for (const sub of data.filter((f) => !f.id)) await removeFolder(bucket, `${folder}/${sub.name}`)
    const files = data.filter((f) => f.id).map((f) => `${folder}/${f.name}`)
    if (files.length === 0) return
    const gone = await store.remove(files)
    if (gone.error || !gone.data?.length) throw new Error('Fotoğraflar silinemedi. Yeniden deneyin.')
  }
}

/** Where e-mail links land: this page on the web, the published site from the app. */
function siteUrl() {
  if (isNative) return SITE_URL
  return window.location.origin + window.location.pathname
}
