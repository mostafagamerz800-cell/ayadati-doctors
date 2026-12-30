/* Ayadati Halan — shell worker (ported from the live site's sw.js, shell part only).
   It keeps the app shell so the app opens fast and still opens with no connection.
   Nothing from Firestore, Google APIs or any other API is ever cached: a doctor must
   never see yesterday's queue because of us. Paths are relative to the worker's scope,
   so the app works at the domain root or under a preview sub-path alike. */

const SHELL_CACHE = 'aya-shell-v1';
const SCOPE = self.registration.scope;
const SHELL = ['./', './index.html'].map((p) => new URL(p, SCOPE).href);

const NEVER_CACHE = [
  'firestore.googleapis.com',
  'identitytoolkit.googleapis.com',
  'securetoken.googleapis.com',
  'firebaseinstallations.googleapis.com',
  'googleapis.com',
  'gstatic.com/firebasejs',
];

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil((async () => {
    const cache = await caches.open(SHELL_CACHE);
    // One failed asset must not abort the whole install.
    await Promise.all(SHELL.map((u) => cache.add(new Request(u, { cache: 'reload' })).catch(() => {})));
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter((n) => n.startsWith('aya-shell-') && n !== SHELL_CACHE).map((n) => caches.delete(n)));
    await self.clients.claim();
  })());
});

function isShellRequest(url, request) {
  if (url.origin !== self.location.origin) return false;
  if (NEVER_CACHE.some((h) => url.hostname.endsWith(h) || url.href.includes(h))) return false;
  if (request.mode === 'navigate') return true;
  return /\.(html|webmanifest|png|svg|ico|css|js|woff2?)$/i.test(url.pathname);
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (!isShellRequest(url, request)) return; // straight to the network, never cached

  if (request.mode === 'navigate') {
    // Network first, so a deploy always reaches the app; the cache is only the offline floor.
    event.respondWith((async () => {
      try {
        const fresh = await Promise.race([
          fetch(new Request(request, { cache: 'no-store' })),
          new Promise((_, reject) => setTimeout(() => reject(new Error('slow')), 4000)),
        ]);
        if (fresh && fresh.ok) {
          const cache = await caches.open(SHELL_CACHE);
          cache.put(new URL('index.html', SCOPE).href, fresh.clone()).catch(() => {});
          return fresh;
        }
        throw new Error('bad response');
      } catch (e) {
        const cache = await caches.open(SHELL_CACHE);
        return (await cache.match(new URL('index.html', SCOPE).href)) || (await cache.match(SHELL[0])) || Response.error();
      }
    })());
    return;
  }

  // Static shell files: serve from cache at once, refresh in the background.
  event.respondWith((async () => {
    const cache = await caches.open(SHELL_CACHE);
    const hit = await cache.match(request);
    const network = fetch(request).then((res) => {
      if (res && res.ok) cache.put(request, res.clone()).catch(() => {});
      return res;
    }).catch(() => null);
    return hit || (await network) || Response.error();
  })());
});
