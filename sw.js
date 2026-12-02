// Çevrimdışı çalışma: uygulama dosyaları ilk açılışta önbelleğe alınır.
// Whisper model dosyaları ayrıca transformers.js'in kendi önbelleğinde ("transformers-cache") durur.
const VERSION = 'konus-v2';
const SHELL = [
  './', './index.html', './app.css', './app.js', './core.js', './stt-worker.js',
  './audio.js', './exercises.js', './progress.js', './sfx.js', './scenes.js',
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
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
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
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  // Önce önbellek (anında açılır, internetsiz çalışır), arkada güncelle.
  e.respondWith(
    caches.open(VERSION).then(async (cache) => {
      const hit = await cache.match(req, { ignoreSearch: true });
      const net = fetch(req).then((res) => {
        if (res.ok) cache.put(req, res.clone());
        return res;
      }).catch(() => hit);
      return hit || net;
    }),
  );
});
