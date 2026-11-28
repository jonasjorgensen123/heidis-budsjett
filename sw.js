// Enkel «nettverk først»-cache, så appen åpner seg selv uten nett.
const C = 'hb-v2';
self.addEventListener('install', (e) => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((n) => n !== C).map((n) => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then((r) => { const k = r.clone(); caches.open(C).then((c) => c.put(e.request, k)); return r; })
    .catch(() => caches.match(e.request)));
});
