import { useEffect, useState, useSyncExternalStore } from 'react'
import type { RealtimeChannel } from '@supabase/supabase-js'
import { supabase } from './supabase'

/** Photos and videos the couple attached to things they did. */
export interface Media {
  id: string
  item_id: string
  path: string
  thumb_path: string | null
  kind: 'photo' | 'video'
  width: number | null
  height: number | null
  added_by: string | null
  created_at: string
}

const BUCKET = 'memories'
/** Supabase's free tier stops a single file at 50 MB. */
export const MAX_VIDEO_BYTES = 50 * 1024 * 1024
/** Photos and videos per done item. */
export const MAX_PER_ITEM = 5
const PHOTO_EDGE = 2048
const THUMB_EDGE = 480

type State = { coupleId: string | null; status: 'idle' | 'loading' | 'ready' | 'error'; rows: Media[] }

let state: State = { coupleId: null, status: 'idle', rows: [] }
const listeners = new Set<() => void>()

function set(next: Partial<State>) {
  state = { ...state, ...next }
  for (const l of listeners) l()
}

function useMediaState(): State {
  return useSyncExternalStore((cb) => {
    listeners.add(cb)
    return () => listeners.delete(cb)
  }, () => state)
}

let channel: RealtimeChannel | null = null

async function load(coupleId: string) {
  if (!supabase) return
  const { data, error } = await supabase.from('media').select('*').eq('couple_id', coupleId).order('created_at')
  if (state.coupleId !== coupleId) return
  if (error) set({ status: 'error' })
  else set({ status: 'ready', rows: data as Media[] })
}

/** Loads the couple's media once and keeps it current while the page is open. */
export function useMedia(coupleId: string | null): State {
  useEffect(() => {
    if (!supabase || !coupleId || state.coupleId === coupleId) return
    const sb = supabase
    if (channel) void sb.removeChannel(channel)
    set({ coupleId, status: 'loading', rows: [] })
    void load(coupleId)
    channel = sb
      .channel(`media:${coupleId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'media', filter: `couple_id=eq.${coupleId}` }, () => void load(coupleId))
      .subscribe()
  }, [coupleId])
  return useMediaState()
}

// Signed links ------------------------------------------------------------------------------

const urls = new Map<string, { url: string; until: number }>()

/** Short-lived links to private files, fetched in one request and reused until near expiry. */
export async function signedUrls(paths: string[], bucket = BUCKET): Promise<Record<string, string>> {
  const now = Date.now()
  const key = (p: string) => `${bucket}/${p}`
  const missing = paths.filter((p) => {
    const hit = urls.get(key(p))
    return !hit || hit.until < now + 60_000
  })
  if (missing.length && supabase) {
    const { data } = await supabase.storage.from(bucket).createSignedUrls(missing, 3600)
    for (const row of data ?? []) if (row.path && row.signedUrl) urls.set(key(row.path), { url: row.signedUrl, until: now + 3600_000 })
  }
  const out: Record<string, string> = {}
  for (const p of paths) {
    const hit = urls.get(key(p))
    if (hit) out[p] = hit.url
  }
  return out
}

/** One private file's link, for an <img>; null while it loads or when there is none. */
export function useSignedUrl(path: string | null | undefined, bucket = BUCKET): string | null {
  const [url, setUrl] = useState<string | null>(null)
  useEffect(() => {
    let alive = true
    setUrl(null)
    if (!path) return
    signedUrls([path], bucket).then((m) => alive && setUrl(m[path] ?? null), () => undefined)
    return () => {
      alive = false
    }
  }, [path, bucket])
  return url
}

// Upload ------------------------------------------------------------------------------------

function canvasBlob(canvas: HTMLCanvasElement, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality))
}

function draw(source: CanvasImageSource, w: number, h: number, edge: number): HTMLCanvasElement {
  const scale = Math.min(1, edge / Math.max(w, h))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(w * scale))
  canvas.height = Math.max(1, Math.round(h * scale))
  canvas.getContext('2d')!.drawImage(source, 0, 0, canvas.width, canvas.height)
  return canvas
}

interface Prepared {
  main: Blob
  ext: string
  thumb: Blob | null
  width?: number
  height?: number
}

/** Photos are shrunk to 2048 px (phone photos are 3–8 MB, this is a few hundred kB). */
async function preparePhoto(file: File): Promise<Prepared> {
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
    const big = draw(bitmap, bitmap.width, bitmap.height, PHOTO_EDGE)
    const small = draw(bitmap, bitmap.width, bitmap.height, THUMB_EDGE)
    bitmap.close()
    const [main, thumb] = await Promise.all([canvasBlob(big, 0.85), canvasBlob(small, 0.8)])
    if (main) return { main, ext: 'jpg', thumb, width: big.width, height: big.height }
  } catch {
    /* a format this browser cannot decode; the original goes up as it is */
  }
  return { main: file, ext: extension(file, 'jpg'), thumb: null }
}

/** A frame from the first second becomes the video's tile; some formats will not give one. */
function videoThumb(file: File): Promise<{ thumb: Blob | null; width?: number; height?: number }> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file)
    const video = document.createElement('video')
    let done = false
    const finish = (out: { thumb: Blob | null; width?: number; height?: number }) => {
      if (done) return
      done = true
      URL.revokeObjectURL(url)
      resolve(out)
    }
    const timer = setTimeout(() => finish({ thumb: null }), 8000)
    video.muted = true
    video.playsInline = true
    video.preload = 'auto'
    video.onloadedmetadata = () => {
      video.currentTime = Math.min(0.5, (video.duration || 1) / 2)
    }
    video.onseeked = async () => {
      clearTimeout(timer)
      try {
        const canvas = draw(video, video.videoWidth, video.videoHeight, THUMB_EDGE)
        finish({ thumb: await canvasBlob(canvas, 0.8), width: video.videoWidth, height: video.videoHeight })
      } catch {
        finish({ thumb: null })
      }
    }
    video.onerror = () => finish({ thumb: null })
    video.src = url
  })
}

function extension(file: File, fallback: string): string {
  const fromName = file.name.split('.').pop()?.toLowerCase()
  if (fromName && /^[a-z0-9]{2,5}$/.test(fromName)) return fromName
  return file.type.split('/')[1]?.replace('quicktime', 'mov') || fallback
}

const uid = () => crypto.randomUUID()

/** A photo for a profile or the couple: shrunk, upright, JPEG. Undecodable formats go up as they are. */
export async function shrinkImage(file: File, edge: number): Promise<{ blob: Blob; type: string; ext: string }> {
  if (!file.type.startsWith('image/') && !/\.(heic|heif)$/i.test(file.name)) throw new MediaError('Yalnızca fotoğraf seçilebilir.')
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
    const canvas = draw(bitmap, bitmap.width, bitmap.height, edge)
    bitmap.close()
    const blob = await canvasBlob(canvas, 0.85)
    if (blob) return { blob, type: 'image/jpeg', ext: 'jpg' }
  } catch {
    /* fall through */
  }
  const ext = extension(file, 'jpg')
  return { blob: file, type: file.type || `image/${ext}`, ext }
}

export const newId = uid

export class MediaError extends Error {}

/** Uploads one file to the couple's folder and records it under the item. */
export async function addMedia(coupleId: string, itemId: string, file: File): Promise<void> {
  if (!supabase) throw new MediaError('Bağlantı yok.')
  const isVideo = file.type.startsWith('video/')
  const isPhoto = file.type.startsWith('image/') || /\.(heic|heif)$/i.test(file.name)
  if (!isVideo && !isPhoto) throw new MediaError(`${file.name}: yalnızca fotoğraf ve video eklenebilir.`)
  if (isVideo && file.size > MAX_VIDEO_BYTES) {
    throw new MediaError(`${file.name}: video 50 MB'tan büyük. Daha kısa bir video seçin.`)
  }

  let prepared: Prepared
  if (isVideo) {
    const { thumb, width, height } = await videoThumb(file)
    prepared = { main: file, ext: extension(file, 'mp4'), thumb, width, height }
  } else {
    prepared = await preparePhoto(file)
  }

  const base = `${coupleId}/${itemId.replace(/[^a-zA-Z0-9_-]/g, '_')}/${uid()}`
  const path = `${base}.${prepared.ext}`
  const thumbPath = prepared.thumb ? `${base}.thumb.jpg` : null
  const bucket = supabase.storage.from(BUCKET)
  const contentType =
    prepared.main instanceof File
      ? file.type || (/^hei[cf]$/.test(prepared.ext) ? `image/${prepared.ext}` : undefined)
      : 'image/jpeg'

  const up = await bucket.upload(path, prepared.main, { contentType, upsert: false })
  if (up.error) throw new MediaError(uploadMessage(file, up.error.message))
  if (thumbPath && prepared.thumb) await bucket.upload(thumbPath, prepared.thumb, { contentType: 'image/jpeg', upsert: false })

  const { error } = await supabase.from('media').insert({
    couple_id: coupleId,
    item_id: itemId,
    path,
    thumb_path: thumbPath,
    kind: isVideo ? 'video' : 'photo',
    width: prepared.width ?? null,
    height: prepared.height ?? null,
  })
  if (error) {
    await bucket.remove([path, ...(thumbPath ? [thumbPath] : [])])
    throw new MediaError(/en çok 5/i.test(error.message) ? `${file.name}: bu anıda zaten ${MAX_PER_ITEM} dosya var.` : `${file.name}: kaydedilemedi.`)
  }
  if (state.coupleId === coupleId) void load(coupleId)
}

function uploadMessage(file: File, raw: string): string {
  if (/exceeded|too large|maximum allowed size/i.test(raw)) return `${file.name}: dosya çok büyük (en çok 50 MB).`
  if (/mime|not supported/i.test(raw)) return `${file.name}: bu dosya türü desteklenmiyor.`
  return `${file.name}: yüklenemedi.`
}

export async function removeMedia(row: Media): Promise<void> {
  if (!supabase) return
  const { error } = await supabase.from('media').delete().eq('id', row.id)
  if (error) throw new MediaError('Silinemedi.')
  await supabase.storage.from(BUCKET).remove([row.path, ...(row.thumb_path ? [row.thumb_path] : [])])
  if (state.coupleId) void load(state.coupleId)
}
