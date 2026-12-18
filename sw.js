/* العوالم المفتوحة — Service Worker: تحميل فوري ودعم اللعب بدون اتصال بعد أول زيارة */
const CACHE = 'owg-v1';
const CORE = [
  './', './index.html', './privacy.html', './manifest.webmanifest', './icon.svg',
  './vendor/three.module.js', './vendor/BufferGeometryUtils.js'
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(CORE)).catch(() => {}).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return; // الخطوط وCDN تُترك للشبكة

  const isHTML = req.mode === 'navigate' || url.pathname.endsWith('.html') || url.pathname === '/';
  if (isHTML) {
    // network-first للصفحات: أحدث نسخة دائمًا، ومع عدم الاتصال نخدم النسخة المخزنة
    e.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy));
          return res;
        })
        .catch(() => caches.match(req).then((r) => r || caches.match('./index.html')))
    );
  } else {
    // cache-first للأصول الكبيرة: سرعة فورية
    e.respondWith(
      caches.match(req).then((r) => r || fetch(req).then((res) => {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(req, copy));
        return res;
      }))
    );
  }
});
