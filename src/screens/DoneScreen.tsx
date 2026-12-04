import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react'
import { createPortal } from 'react-dom'
import { Cover } from '../components/Cover'
import { ROUTES } from '../components/Dock'
import { IconBack, IconClose, IconPlay, IconPlus } from '../components/Icons'
import { useAccount, type Me } from '../lib/account'
import { longDate } from '../lib/format'
import { addMedia, MAX_PER_ITEM, MediaError, removeMedia, signedUrls, useMedia, type Media } from '../lib/media'
import { liveItems, useStore } from '../lib/store'
import { KIND_LABEL, type Item } from '../lib/types'

/** What the two of them actually did, newest first, each with the photos and videos from that day. */
export function DoneScreen() {
  const { doc } = useStore()
  const account = useAccount()
  const me = account.status === 'signedIn' ? account.me : null
  const coupleId = me?.couple?.id ?? null
  const media = useMedia(coupleId)
  const [viewing, setViewing] = useState<{ itemId: string; index: number } | null>(null)

  const done = useMemo(
    () => liveItems(doc).filter((i) => i.doneAt).sort((a, b) => (b.doneAt ?? 0) - (a.doneAt ?? 0)),
    [doc],
  )
  const byItem = useMemo(() => {
    const map = new Map<string, Media[]>()
    for (const row of media.rows) map.set(row.item_id, [...(map.get(row.item_id) ?? []), row])
    return map
  }, [media.rows])

  if (!me?.couple) {
    return (
      <div className="page page--narrow">
        <header className="title"><div><h1>Yapılanlar</h1></div></header>
        <p className="empty">Eşleştiğinizde birlikte yaptıklarınız burada, fotoğraf ve videolarıyla birikir. <a className="link" href={ROUTES.settings}>Eşleş</a></p>
      </div>
    )
  }

  const count = media.rows.length
  return (
    <div className="page page--narrow">
      <header className="title">
        <div>
          <h1>Yapılanlar</h1>
          <p className="title__sub">
            {done.length} anı{count ? ` · ${count} fotoğraf ve video` : ''} · yalnızca ikiniz görebilirsiniz
          </p>
        </div>
      </header>

      {media.status === 'error' && <p className="title__sub title__sub--bad">Fotoğraflar yüklenemedi. Sayfayı yenileyin.</p>}

      {done.length === 0 ? (
        <p className="empty">
          Henüz yapılan bir şey yok. Eklediklerim'de bir kaydı açıp <b>Yaptık</b> deyin ya da Ne Yapsak'ta kazananı yapınca işaretleyin; burada birikir.
        </p>
      ) : (
        <div className="memories">
          {done.map((item) => (
            <DoneCard
              key={item.id}
              item={item}
              coupleId={me.couple!.id}
              rows={byItem.get(item.id) ?? []}
              onOpen={(index) => setViewing({ itemId: item.id, index })}
            />
          ))}
        </div>
      )}

      {viewing && <Viewer me={me} rows={byItem.get(viewing.itemId) ?? []} start={viewing.index} onClose={() => setViewing(null)} />}
    </div>
  )
}

function useSigned(paths: string[]): Record<string, string> {
  const key = paths.join('|')
  const [map, setMap] = useState<Record<string, string>>({})
  useEffect(() => {
    if (!paths.length) return
    let alive = true
    void signedUrls(paths).then((m) => alive && setMap(m))
    return () => {
      alive = false
    }
  }, [key])
  return map
}

function DoneCard({ item, coupleId, rows, onOpen }: { item: Item; coupleId: string; rows: Media[]; onOpen: (index: number) => void }) {
  const input = useRef<HTMLInputElement>(null)
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null)
  const [errors, setErrors] = useState<string[]>([])
  const tiles = useSigned(rows.map((r) => r.thumb_path ?? r.path))

  const pick = async (e: ChangeEvent<HTMLInputElement>) => {
    const chosen = Array.from(e.target.files ?? [])
    e.target.value = ''
    if (!chosen.length) return
    const room = MAX_PER_ITEM - rows.length
    const files = chosen.slice(0, Math.max(0, room))
    const failed: string[] = []
    if (chosen.length > files.length) {
      failed.push(
        room > 0
          ? `Bir anıya en çok ${MAX_PER_ITEM} dosya eklenebilir; seçtiklerinizden ilk ${room} tanesi eklendi.`
          : `Bu anıda zaten ${MAX_PER_ITEM} dosya var. Yenisini eklemek için birini silin.`,
      )
    }
    setErrors([])
    if (!files.length) {
      setErrors(failed)
      return
    }
    setProgress({ done: 0, total: files.length })
    for (let i = 0; i < files.length; i++) {
      try {
        await addMedia(coupleId, item.id, files[i])
      } catch (err) {
        failed.push(err instanceof MediaError ? err.message : `${files[i].name}: yüklenemedi.`)
      }
      setProgress({ done: i + 1, total: files.length })
    }
    setProgress(null)
    setErrors(failed)
  }

  const meta = [KIND_LABEL[item.kind], item.venue, item.addedBy ? `${item.addedBy} ekledi` : ''].filter(Boolean).join(' · ')

  return (
    <article className="memory">
      <header className="memory__head">
        <Cover src={item.image} title={item.title} kind={item.kind} className="memory__cover" />
        <div className="memory__text">
          <p className="memory__date">{longDate(item.doneAt!)}</p>
          <h2 className="memory__title">{item.title}</h2>
          <p className="memory__meta">{meta}</p>
        </div>
      </header>

      <div className="gallery">
        {rows.map((row, i) => {
          const src = tiles[row.thumb_path ?? row.path]
          const showImage = src && (row.kind === 'photo' || row.thumb_path)
          return (
            <button
              key={row.id}
              className={`gallery__tile${row.kind === 'video' ? ' gallery__tile--video' : ''}`}
              aria-label={row.kind === 'video' ? 'Videoyu aç' : 'Fotoğrafı aç'}
              onClick={() => onOpen(i)}
            >
              {showImage ? <img src={src} alt="" loading="lazy" decoding="async" /> : <span className="gallery__blank" />}
              {row.kind === 'video' && <span className="gallery__play"><IconPlay /></span>}
            </button>
          )
        })}
        {(rows.length < MAX_PER_ITEM || progress) && (
          <button className="gallery__add" onClick={() => input.current?.click()} disabled={Boolean(progress)}>
            <IconPlus />
            <span>
              {progress ? `${progress.done}/${progress.total}` : rows.length ? `Ekle · ${rows.length}/${MAX_PER_ITEM}` : `Fotoğraf / video ekle · en çok ${MAX_PER_ITEM}`}
            </span>
          </button>
        )}
        <input ref={input} type="file" accept="image/*,video/*" multiple hidden onChange={(e) => void pick(e)} />
      </div>

      {progress && <p className="memory__status" role="status">Yükleniyor: {progress.done}/{progress.total}. Sayfadan çıkmayın.</p>}
      {errors.map((e) => <p key={e} className="memory__status memory__status--bad" role="alert">{e}</p>)}
    </article>
  )
}

function Viewer({ me, rows, start, onClose }: { me: Me; rows: Media[]; start: number; onClose: () => void }) {
  const [index, setIndex] = useState(start)
  const [confirming, setConfirming] = useState(false)
  const [error, setError] = useState('')
  const row = rows[Math.min(index, rows.length - 1)]
  const links = useSigned(row ? [row.path] : [])
  const src = row ? links[row.path] : undefined

  const names: Record<string, string> = { [me.id]: me.name || 'Sen' }
  if (me.couple) names[me.couple.partner.id] = me.couple.partner.name || 'Eşin'

  const go = (step: number) => {
    setConfirming(false)
    setError('')
    setIndex((i) => (i + step + rows.length) % rows.length)
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
      if (e.key === 'ArrowRight' && rows.length > 1) go(1)
      if (e.key === 'ArrowLeft' && rows.length > 1) go(-1)
    }
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [rows.length])

  // The last one was deleted (here or on the other phone).
  useEffect(() => {
    if (!rows.length) onClose()
  }, [rows.length, onClose])

  if (!row) return null

  const del = async () => {
    try {
      await removeMedia(row)
      setConfirming(false)
      setIndex((i) => Math.max(0, Math.min(i, rows.length - 2)))
    } catch (err) {
      setError((err as Error).message)
    }
  }

  const who = row.added_by ? names[row.added_by] : undefined
  // Rendered at the top of the page: the page container is its own layer, under the navigator.
  return createPortal(
    <div className="viewer" role="dialog" aria-modal="true" aria-label={row.kind === 'video' ? 'Video' : 'Fotoğraf'}>
      <div className="viewer__bar">
        <button className="viewer__btn" onClick={onClose} aria-label="Kapat"><IconClose /></button>
        <span className="viewer__count">{rows.length > 1 ? `${index + 1} / ${rows.length}` : ''}</span>
        {confirming ? (
          <span className="viewer__confirm">
            <button className="btn btn--small btn--ghost viewer__danger" onClick={() => void del()}>Sil</button>
            <button className="btn btn--small btn--text" onClick={() => setConfirming(false)}>Vazgeç</button>
          </span>
        ) : (
          <button className="btn btn--small btn--text" onClick={() => setConfirming(true)}>Sil</button>
        )}
      </div>

      <div className="viewer__stage" onClick={(e) => e.target === e.currentTarget && onClose()}>
        {!src ? (
          <span className="viewer__wait">Yükleniyor</span>
        ) : row.kind === 'video' ? (
          <video key={row.id} src={src} controls playsInline autoPlay className="viewer__media" />
        ) : (
          <img key={row.id} src={src} alt="" className="viewer__media" />
        )}
        {rows.length > 1 && (
          <>
            <button className="viewer__nav viewer__nav--prev" onClick={() => go(-1)} aria-label="Önceki"><IconBack /></button>
            <button className="viewer__nav viewer__nav--next" onClick={() => go(1)} aria-label="Sonraki"><IconBack /></button>
          </>
        )}
      </div>

      <p className="viewer__caption">
        {[who ? `${who} ekledi` : '', longDate(row.created_at)].filter(Boolean).join(' · ')}
        {error && <span className="viewer__error"> · {error}</span>}
      </p>
    </div>,
    document.body,
  )
}
