// Çevrimdışı çalışma.
// - Uygulama dosyaları (html/js/css/json): önce internet (her zaman en yeni sürüm), internet yoksa önbellek.
// - vendor/ (büyük motor dosyaları): önce önbellek.
// Whisper model dosyaları ayrıca transformers.js'in kendi önbelleğinde ("transformers-cache") durur.
const VERSION = 'konus-v5';
const SHELL = [
  './', './index.html', './app.css', './app.js', './core.js', './stt-worker.js',
  './audio.js', './exercises.js', './progress.js', './sfx.js', './landmarks.js',
  './manifest.webmanifest',
  './icons/icon-192.png', './icons/icon-512.png', './icons/apple-touch-icon.png',
  './vendor/transformers.min.js', './vendor/ort-wasm-simd-threaded.mjs', './vendor/ort-wasm-simd-threaded.wasm',
  './lessons/index.json', './lessons/placement.json',
  './lessons/a1_u01_greetings.json', './lessons/a1_u02_family.json', './lessons/a1_u03_routine.json',
  './lessons/a1_u04_cafe.json', './lessons/a1_u05_shopping.json', './lessons/a1_u06_directions.json',
  './lessons/a1_u07_weather.json', './lessons/a1_u08_hobbies.json', './lessons/a1_u09_home.json',
  './lessons/a1_u10_weekend.json',
];

self.addEventListener('install', (e) => {
  // cache: 'reload' → tarayıcının HTTP önbelleğini atla, sunucudaki güncel dosyayı al.
  e.waitUntil(
    caches.open(VERSION)
      .then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: 'reload' }))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('konus-') && k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;

  if (url.pathname.includes('/vendor/')) {
    e.respondWith(caches.match(req, { ignoreSearch: true }).then((hit) => hit || fetch(req)));
    return;
  }
  e.respondWith((async () => {
    const cache = await caches.open(VERSION);
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 4000); // zayıf bağlantıda 4 sn sonra önbelleğe dön
      const res = await fetch(req, { cache: 'no-cache', signal: ctrl.signal });
      clearTimeout(timer);
      if (res.ok) cache.put(req, res.clone());
      return res;
    } catch {
      return (await cache.match(req, { ignoreSearch: true })) || (await cache.match('./index.html')) || Response.error();
    }
  })());
});
