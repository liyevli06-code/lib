/* SmartRoute service worker.
 * Yalnız tətbiq qabığını (HTML/JS/CSS/şriftlər) keşləyir ki, tətbiq ana ekrandan sürətli açılsın.
 * API cavabları və xəritə lövhələri KEŞLƏNMİR: marşrut və dayanacaq məlumatı həmişə serverdən gəlir,
 * köhnəlmiş məlumat real kimi göstərilmir. */
const CACHE = 'smartroute-shell-v1';

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(['/', '/manifest.webmanifest', '/icon-192.png'])).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return;

  if (req.mode === 'navigate') {
    // səhifə: əvvəl şəbəkə, internet yoxdursa keşlənmiş qabıq
    e.respondWith(fetch(req).then((r) => { const c = r.clone(); caches.open(CACHE).then((x) => x.put('/', c)); return r; }).catch(() => caches.match('/')));
    return;
  }
  if (url.pathname.startsWith('/assets/')) {
    // adlarında hash olan fayllar dəyişməzdir: keşdən ver
    e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((r) => { const c = r.clone(); caches.open(CACHE).then((x) => x.put(req, c)); return r; })));
  }
});
