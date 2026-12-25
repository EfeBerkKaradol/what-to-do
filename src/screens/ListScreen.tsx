import { useMemo, useState } from 'react'
import { useSyncStatus } from '../App'
import { AddSheet } from '../components/AddSheet'
import { currentMe } from '../lib/account'
import { Cover } from '../components/Cover'
import { detailHref, ROUTES } from '../components/Dock'
import { IconChevron, IconOut, IconPlus } from '../components/Icons'
import { subline } from '../components/ItemRow'
import { ago, stamp } from '../lib/format'
import { liveItems, patchItem, removeItem, useStore } from '../lib/store'
import { planFor } from '../lib/venues'
import { KIND_LABEL, type Item, type Kind } from '../lib/types'

type Filter = 'all' | Kind | 'done'

const KINDS: Kind[] = ['activity', 'place', 'event', 'movie', 'series']

export function syncLine(status: ReturnType<typeof useSyncStatus>): string {
  switch (status.state) {
    case 'syncing':
      return 'Eşitleniyor'
    case 'idle': {
      const partner = currentMe()?.couple?.partner
      const whose = partner ? (partner.name ? `${partner.name} ile ortak liste` : 'Eşinle ortak liste') : 'Yalnızca senin listen'
      return `${whose} · eşitlendi ${stamp(status.at)}`
    }
    case 'error':
      return status.message
    default:
      return 'Yalnızca bu cihazda'
  }
}

/** The one list: what they typed in themselves and what they picked from Keşfet. */
export function ListScreen() {
  const { doc } = useStore()
  const status = useSyncStatus()
  const [chosen, setFilter] = useState<Filter>('all')
  const [open, setOpen] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)

  const items = useMemo(() => liveItems(doc), [doc])
  const active = items.filter((i) => !i.doneAt)
  const done = items.filter((i) => i.doneAt)

  const tabs: { id: Filter; label: string; n: number }[] = [
    { id: 'all', label: 'Tümü', n: active.length },
    ...KINDS.map((k) => ({ id: k as Filter, label: KIND_LABEL[k], n: active.filter((i) => i.kind === k).length })).filter((t) => t.n > 0),
    ...(done.length > 0 ? [{ id: 'done' as Filter, label: 'Yapıldı', n: done.length }] : []),
  ]
  // A tab goes away with its last item; the whole list takes over.
  const filter = tabs.some((t) => t.id === chosen) ? chosen : 'all'
  const shown = filter === 'all' ? active : filter === 'done' ? done : active.filter((i) => i.kind === filter)

  return (
    <div className="page page--narrow">
      <header className="title">
        <div>
          <h1>Listem</h1>
          <p className={`title__sub${status.state === 'error' ? ' title__sub--bad' : ''}`}>{status.state === 'idle' ? syncLine(status).split(' · ')[0] : syncLine(status)}</p>
        </div>
        <button className="btn btn--primary title__act" onClick={() => setAdding(true)}><IconPlus /> Ekle</button>
      </header>

      {tabs.length > 1 && <div className="tabs" role="tablist" aria-label="Tür">
        {tabs.map((t) => (
          <button key={t.id} role="tab" aria-selected={filter === t.id} className="tab" onClick={() => setFilter(t.id)}>
            {t.label} <span className="num tab__n">{t.n}</span>
          </button>
        ))}
      </div>}

      {shown.length === 0 ? (
        <div className="start">
          <h2>{done.length > 0 ? 'Listeniz bitti, tebrikler' : 'Listeniz boş'}</h2>
          <p>Keşfet’te hoşunuza gideni kalple işaretleyin ya da aklınızdakini kendiniz yazın. Karar verirken önce bu liste gelir.</p>
          <div className="start__acts">
            <a className="btn btn--primary btn--big" href={ROUTES.explore}>Keşfet’e git</a>
            <button className="btn btn--ghost btn--big" onClick={() => setAdding(true)}>Kendim yazayım</button>
          </div>
        </div>
      ) : (
        <ul className="rows rows--list">
          {shown.map((item) => (
            <ListRow key={item.id} item={item} open={open === item.id} onToggle={() => setOpen(open === item.id ? null : item.id)} />
          ))}
        </ul>
      )}

      {adding && <AddSheet onClose={() => setAdding(false)} />}
    </div>
  )
}

function ListRow({ item, open, onToggle }: { item: Item; open: boolean; onToggle: () => void }) {
  const map = planFor(item).links[0]
  const added = [item.addedBy ? `${item.addedBy} ekledi` : '', ago(item.createdAt)].filter(Boolean).join(' · ')
  return (
    <li className={`item${open ? ' item--open' : ''}`}>
      <button className="row row--button" aria-expanded={open} onClick={onToggle}>
        <Cover src={item.image} title={item.title} kind={item.kind} className="row__media" />
        <span className="row__text">
          <span className="row__title">{item.title}</span>
          <span className="row__sub">{subline(item)}</span>
        </span>
        <span className="row__trail"><IconChevron open={open} /></span>
      </button>
      {open && (
        <div className="item__more">
          {item.note && <p className="item__note">{item.note}</p>}
          <p className="item__meta">{item.doneAt ? `Yapıldı: ${ago(item.doneAt)} · ` : ''}{added}</p>
          <div className="item__actions">
            {item.doneAt ? (
              <>
                {currentMe()?.couple && <a className="btn btn--ghost btn--small" href={ROUTES.done}>Fotoğraf ekle</a>}
                <button className="btn btn--ghost btn--small" onClick={() => patchItem(item.id, { doneAt: undefined })}>Listeye geri al</button>
              </>
            ) : (
              <button className="btn btn--ghost btn--small" onClick={() => patchItem(item.id, { doneAt: Date.now() })}>Yaptık</button>
            )}
            {item.ref && <a className="btn btn--ghost btn--small" href={detailHref(item.ref)}>Ayrıntı</a>}
            {map && item.kind !== 'series' && (
              <a className="btn btn--ghost btn--small" href={map.url} target="_blank" rel="noreferrer">Haritada aç <IconOut /></a>
            )}
            {item.url && !item.ref && (
              <a className="btn btn--ghost btn--small" href={item.url} target="_blank" rel="noreferrer">Ayrıntı <IconOut /></a>
            )}
            <button className="btn btn--text btn--small btn--danger" onClick={() => removeItem(item.id)}>Çıkar</button>
          </div>
        </div>
      )}
    </li>
  )
}
