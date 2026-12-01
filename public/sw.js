// Sazón service worker — app-shell caching with network-first HTML.
//
// Goal: a UI change you deploy to Vercel should reach every installed
// (including TWA/Play Store) user immediately, with no store update.
// So the HTML document is always fetched fresh from the network first;
// caching only kicks in offline. Static JS/CSS/images are fingerprinted
// per build by Vite, so those ARE safe to cache aggressively.

const CACHE_NAME = 'sazon-shell-v4';
// Local dev (`npm run dev`): never cache or intercept — Vite serves unhashed /src files.
const IS_LOCAL = self.location.hostname === 'localhost' || self.location.hostname === '127.0.0.1';
const APP_SHELL = ['/', '/manifest.json', '/icons/icon-192.png', '/icons/icon-512.png'];

self.addEventListener('install', (event) => {
  self.skipWaiting();
  if (IS_LOCAL) return;
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL).catch(() => {}))
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      // On localhost wipe every cache (incl. this one) so an old dev session is unstuck; elsewhere drop old versions.
      .then((keys) => Promise.all(keys.filter((k) => IS_LOCAL || k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
      .then(() => { if (IS_LOCAL) return self.registration.unregister(); })
  );
});

self.addEventListener('fetch', (event) => {
  if (IS_LOCAL) return; // let the browser go straight to the Vite dev server
  const { request } = event;
  if (request.method !== 'GET') return;

  // Page loads: network first (fresh code every time), cached shell if offline.
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put('/', copy));
          return response;
        })
        .catch(() => caches.match('/'))
    );
    return;
  }

  // Everything else (hashed JS/CSS/images): cache first, network fallback.
  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached;
      return fetch(request).then((response) => {
        // Never cache an HTML response for a script/style/image request: during a deploy the
        // SPA rewrite can answer a missing hashed file with index.html (status 200), and
        // caching that would leave the app blank until the cache is cleared.
        const type = response.headers.get('content-type') || ''
        if (response.ok && !type.includes('text/html') && new URL(request.url).origin === location.origin) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
        }
        return response;
      });
    })
  );
});
