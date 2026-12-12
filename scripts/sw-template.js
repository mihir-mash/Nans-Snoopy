const prefix = 'nans-meadow-cache-'
const cacheName = prefix + '__VERSION__'
const core = __CORE__
const photos = __PHOTOS__
const known = new Set([...core, ...photos])
async function cacheFile(cache, url) {
  if (await cache.match(url)) return
  const response = await fetch(url, { credentials: 'same-origin', cache: 'reload' })
  const type = response.headers.get('content-type') || ''
  if (!response.ok || response.redirected || (!url.endsWith('.html') && type.includes('text/html')))
    throw new Error('Unavailable asset')
  await cache.put(url, response)
}
async function fill(urls) {
  const cache = await caches.open(cacheName)
  for (let i = 0; i < urls.length; i += 4)
    await Promise.all(urls.slice(i, i + 4).map((url) => cacheFile(cache, url)))
}
self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      await fill(core)
      // Rewarm the optional photographs if an earlier build started caching them.
      for (const key of await caches.keys()) {
        if (!key.startsWith(prefix) || key === cacheName) continue
        const previous = await caches.open(key)
        if (
          (await previous.keys()).some((request) => photos.includes(new URL(request.url).pathname))
        ) {
          await fill(photos).catch(() => {})
          break
        }
      }
    })(),
  )
})
self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      for (const k of await caches.keys())
        if (k.startsWith(prefix) && k !== cacheName) await caches.delete(k)
      await self.clients.claim()
    })(),
  )
})
self.addEventListener('message', (event) => {
  if (event.data === 'cache-flight-photos') event.waitUntil(fill(photos).catch(() => {}))
})
self.addEventListener('fetch', (event) => {
  const req = event.request,
    url = new URL(req.url)
  if (req.method !== 'GET' || url.origin !== self.location.origin) return
  if (req.mode === 'navigate' && (url.pathname === '/' || url.pathname === '/index.html')) {
    event.respondWith(
      (async () => {
        const shell = async () => await (await caches.open(cacheName)).match('/index.html')
        try {
          const response = await fetch(req)
          // Honor online authorization and redirects, even when the shell is cached.
          if (!response.ok || response.redirected) return response
          const revision = /<meta name="meadow-build" content="([a-f0-9]+)"/.exec(
            await response.clone().text(),
          )?.[1]
          // The next worker takes over after all old app windows close.
          if (revision && cacheName !== prefix + revision) return (await shell()) || response
          return response
        } catch {
          return (await shell()) || Response.error()
        }
      })(),
    )
    return
  }
  if (!known.has(url.pathname)) return
  event.respondWith(
    (async () => {
      const cache = await caches.open(cacheName)
      const saved = await cache.match(url.pathname)
      if (!saved) {
        const response = await fetch(req)
        if (
          response.status === 200 &&
          !response.redirected &&
          !response.headers.get('content-type')?.includes('text/html')
        )
          await cache.put(url.pathname, response.clone())
        return response
      }
      const range = req.headers.get('range')?.match(/^bytes=(\d+)-(\d*)$/)
      if (!range) return saved
      const buf = await saved.arrayBuffer(),
        start = Number(range[1]),
        end = range[2] ? Math.min(Number(range[2]), buf.byteLength - 1) : buf.byteLength - 1
      if (start > end || start >= buf.byteLength)
        return new Response(null, {
          status: 416,
          headers: { 'Content-Range': 'bytes */' + buf.byteLength },
        })
      return new Response(buf.slice(start, end + 1), {
        status: 206,
        headers: {
          'Content-Type': saved.headers.get('content-type') || 'audio/mpeg',
          'Accept-Ranges': 'bytes',
          'Content-Length': String(end - start + 1),
          'Content-Range': 'bytes ' + start + '-' + end + '/' + buf.byteLength,
        },
      })
    })(),
  )
})
