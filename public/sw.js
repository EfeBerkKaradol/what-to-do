// Lets the site be installed and opened without a connection. Always asks the network first,
// so a new version is never held back; the copy is only for when there is no answer.
// 'neyapsak-' is the app's earlier name; its copies are cleared too.
const CACHE = 'etkinlikfikrim-1'

self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => /^(neyapsak|etkinlikfikrim)-/.test(k) && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  const url = new URL(request.url)
  // Only this site's own files; accounts, lists and other people's pictures are never kept here.
  if (request.method !== 'GET' || url.origin !== self.location.origin) return
  // The daily files carry the hour in their address, and e-mail links carry a code: keep one copy, without it.
  const key = url.origin + url.pathname
  event.respondWith(
    fetch(request)
      .then((res) => {
        if (res.ok && res.status === 200) {
          const copy = res.clone()
          event.waitUntil(caches.open(CACHE).then((c) => c.put(key, copy)))
        }
        return res
      })
      .catch(async () => (await caches.match(key)) ?? Response.error()),
  )
})
