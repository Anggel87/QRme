const CACHE = 'qrme-shell-v3';
const PREFIX = 'qrme-shell-';
const FILES = ['./', './index.html', './styles.css', './app.js', './contact.js', './db.js', './vendor/qrcode.js', './vendor/qrcode-utf8.js', './manifest.json', './icons/icon-192.png', './icons/icon-512.png', './icons/maskable-192.png', './icons/maskable-512.png'];
self.addEventListener('install', event => event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(FILES))));
self.addEventListener('activate', event => event.waitUntil((async () => {
  await Promise.all((await caches.keys()).filter(key => key.startsWith(PREFIX) && key !== CACHE).map(key => caches.delete(key)));
  await self.clients.claim();
})()));
self.addEventListener('fetch', event => {
  const request = event.request; const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin || !url.href.startsWith(self.registration.scope)) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE); const canonical = new URL(url); canonical.search = '';
    const cached = await cache.match(canonical.href); if (cached) return cached;
    try { return await fetch(request); }
    catch { if (request.mode === 'navigate') return await cache.match(new URL('./index.html', self.registration.scope).href); return new Response('Sin conexión.', { status: 503 }); }
  })());
});
