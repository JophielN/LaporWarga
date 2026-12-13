// Service worker LaporWarga.
// Sengaja minimal: halaman selalu diambil dari jaringan (data laporan harus terbaru
// dan banyak halaman bergantung pada login). Saat offline, tampilkan offline.html.
// Naikkan versinya setiap offline.html berubah, supaya HP yang sudah memasang aplikasi ikut mendapat versi baru.
const CACHE = "laporwarga-v2";
const OFFLINE_URL = "/offline.html";

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.add(new Request(OFFLINE_URL, { cache: "reload" }))));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.mode !== "navigate") return;
  event.respondWith(
    fetch(event.request).catch(async () => {
      const cache = await caches.open(CACHE);
      return (await cache.match(OFFLINE_URL)) ?? Response.error();
    }),
  );
});
