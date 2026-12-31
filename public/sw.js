// Keeps a copy of the site on the phone, so it opens instantly and without a connection.
const CACHE = 'site';

async function save() {
  const page = await fetch('/', { cache: 'no-cache' });
  if (!page.ok) throw new Error(`The site answered ${page.status}`);
  const html = await page.clone().text();
  const files = ['/', ...[...html.matchAll(/(?:src|href)="(\/[^"]+)"/g)].map(m => m[1])];
  const cache = await caches.open(CACHE);
  await cache.addAll(files.filter(f => f !== '/'));
  // The page goes last, so it never points at files we don't have yet. It keeps its security headers.
  await cache.put('/', page);
  for (const key of await cache.keys()) if (!files.includes(new URL(key.url).pathname)) await cache.delete(key);
}

self.addEventListener('install', e => e.waitUntil(save().then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  if (e.request.mode === 'navigate' && url.pathname === '/') {
    // Open the saved copy now. A new version shows up the next time the app opens.
    e.respondWith(caches.match('/').then(hit => hit ?? fetch(e.request)));
    e.waitUntil(save().catch(() => {}));
  } else e.respondWith(caches.match(e.request).then(hit => hit ?? fetch(e.request)));
});
