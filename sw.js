/* Keeps RepSet working offline: the app's own files are saved on install,
   exercise pictures are saved the first time they are shown. */
const VERSION = 'repset-v15';
const SHELL = ['./', 'index.html', 'style.css', 'app.js', 'manifest.webmanifest',
  'data/guides.json', 'data/catalog.json', 'data/Monday.csv', 'data/Thursday.csv',
  'fonts/barlow-condensed-600.woff2', 'fonts/barlow-condensed-700.woff2', 'fonts/barlow-condensed-800.woff2', 'icons/icon-180.png', 'images/face-pull.jpg', 'images/chest-fly-dumbbells.png', 'images/shoulder-press-dumbbells.png', 'images/plank.webp', 'images/biceps-curl-standing.jpg', 'icons/icon-192.png', 'icons/icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const c = await caches.open(VERSION);
    await c.addAll(SHELL);
    // Also save the hand-picked exercise pictures, so they show in a gym with no signal.
    try {
      const guides = await (await fetch('data/guides.json')).json();
      const pics = await caches.open('repset-pictures');
      await Promise.all(guides.flatMap(g => g.images || []).map(u =>
        fetch(u, { mode: 'no-cors' }).then(r => pics.put(u, r)).catch(() => {})));
    } catch { /* best effort */ }
    self.skipWaiting();
  })());
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== VERSION && k !== 'repset-pictures') await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  // Google Sheet: always from the network (the app keeps its own offline copy).
  if (url.hostname.endsWith('google.com') || url.hostname.endsWith('googleusercontent.com')) return;
  // Exercise pictures: saved copy first, then the network.
  if (url.hostname.endsWith('wger.de')) {
    e.respondWith(caches.open('repset-pictures').then(async c => {
      const hit = await c.match(e.request.url);
      if (hit) return hit;
      const r = await fetch(e.request.url, { mode: 'no-cors' });
      c.put(e.request.url, r.clone());
      return r;
    }));
    return;
  }
  // The app itself: network first so updates arrive, saved copy when offline.
  if (url.origin === location.origin) {
    // no-cache: always ask GitHub whether the file changed, so updates show on the next open.
    e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => {
      const copy = r.clone();
      caches.open(VERSION).then(c => c.put(e.request, copy));
      return r;
    }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match('index.html'))));
  }
});
