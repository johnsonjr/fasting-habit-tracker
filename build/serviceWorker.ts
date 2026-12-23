import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import type { Plugin } from 'vite'

const STATIC_FILES = ['favicon.svg', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png']

// Emits sw.js with the exact file list of this build, so the app opens offline.
export function serviceWorker(): Plugin {
  return {
    name: 'daymark-service-worker',
    apply: 'build',
    enforce: 'post',
    generateBundle(_options, bundle) {
      const files = ['./', ...Object.keys(bundle), ...STATIC_FILES]
      const hash = createHash('sha256')
      for (const item of Object.values(bundle)) hash.update(item.type === 'chunk' ? item.code : item.source)
      for (const file of STATIC_FILES) hash.update(readFileSync(`public/${file}`))
      this.emitFile({ type: 'asset', fileName: 'sw.js', source: source(`daymark-${hash.digest('hex').slice(0, 12)}`, files) })
    },
  }
}

// The origin is shared by every GitHub Pages project of one user, so only
// caches with this app's prefix are ever deleted.
const source = (cache: string, files: string[]) => `const CACHE = ${JSON.stringify(cache)}
const FILES = ${JSON.stringify(files)}

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(FILES.map((file) => new Request(file, { cache: 'reload' })))).then(() => self.skipWaiting()))
})

self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((key) => key.startsWith('daymark-') && key !== CACHE).map((key) => caches.delete(key))))
    .then(() => self.clients.claim()))
})

// Pages come from the network when possible so updates show at once; assets are cache first.
self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET' || new URL(request.url).origin !== location.origin) return
  event.respondWith(request.mode === 'navigate'
    ? fetch(request).catch(() => caches.match('./', { cacheName: CACHE }))
    : caches.match(request, { cacheName: CACHE, ignoreVary: true }).then((hit) => hit ?? fetch(request)))
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  event.waitUntil(self.clients.matchAll({ type: 'window' }).then((windows) =>
    windows[0] ? windows[0].focus() : self.clients.openWindow('./')))
})
`
