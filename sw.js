/* Service worker: preloads all app files (offline use) and otherwise fetches
   network first, so HTML, CSS and JS always come from the same deploy.
   Updates are silent: a new deploy replaces the cache without a message. */
// __VERSION__ is replaced by x.yy.zzz on deploy (.github/workflows/deploy.yml).
const VERSION = '__VERSION__';
const CACHE = `eieruhr-${VERSION}`;

// The deploy replaces this list with all uploaded files.
const FILES = /*__FILES__*/['./', 'index.html', 'app.js', 'eggs.js', 'steak.js', 'timer.js', 'style.css', 'manifest.webmanifest', 'icons/icon.svg', 'icons/icon-192.png'];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await Promise.all(FILES.map((f) => cache.add(new Request(f, { cache: 'reload' })).catch(() => {})));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Network first; the cache only helps offline or after a 4 s timeout.
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const net = req.mode === 'navigate' ? fetch(req) : fetch(req, { cache: 'no-cache' });
      const res = await withTimeout(net, 4000);
      if (res && res.ok) cache.put(req, res.clone());
      return res;
    } catch {
      return (await cache.match(req, { ignoreSearch: true }))
        || (req.mode === 'navigate' ? await cache.match(new URL('index.html', self.registration.scope).href) : null)
        || Response.error();
    }
  })());
});

// Tapping a notification brings the app back to the front.
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    if (all.length) return all[0].focus();
    return self.clients.openWindow('./');
  })());
});

function withTimeout(promise, ms) {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('timeout')), ms);
    promise.then((v) => { clearTimeout(t); resolve(v); }, (e) => { clearTimeout(t); reject(e); });
  });
}
