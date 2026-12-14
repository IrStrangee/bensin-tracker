// Service worker: menyimpan file aplikasi supaya bisa dibuka offline.
// Setiap kali kamu mengubah kode, NAIKKAN nomor versi ini supaya HP mengambil versi baru.
const VERSI = 'bensin-v4';
const FILE = [
  './',
  './index.html',
  './style.css',
  './app.js',
  './manifest.json',
  './icons/icon.svg',
  './icons/icon-180.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSI).then((c) => c.addAll(FILE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((kunci) => Promise.all(kunci.filter((k) => k !== VERSI).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Coba ambil dari internet dulu (supaya selalu terbaru), kalau offline pakai simpanan.
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    fetch(e.request)
      .then((res) => {
        const salinan = res.clone();
        caches.open(VERSI).then((c) => c.put(e.request, salinan));
        return res;
      })
      .catch(() => caches.match(e.request, { ignoreSearch: true }))
  );
});
