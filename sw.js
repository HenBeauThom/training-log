/* Bump VERSION with every release, together with APP_VERSION in app.js. Open apps then update themselves. */
const VERSION = "training-log-16";
const FILES = ["./", "index.html", "app.css", "skin.js", "catalog.js", "core.js", "charts.js", "sloth.js", "heads.js", "cloud.js", "app.js",
  "vendor/firebase-app-compat.js", "vendor/firebase-auth-compat.js", "vendor/firebase-firestore-compat.js", "manifest.webmanifest",
  "fonts/abril.woff2", "fonts/instrument-500.woff2", "fonts/instrument-600.woff2", "fonts/instrument-700.woff2", "icons/blobski-192.png", "icons/blobski-512.png",
  ...["blobski", "glacier", "fern"].flatMap(k => [`icons/${k}-180.png`, ...["light", "dark", 1, 2, 3].map(n => `skins/${k}-${n}.webp`)])];

self.addEventListener("install", e => e.waitUntil(
  caches.open(VERSION)
    .then(c => c.addAll(FILES.map(f => new Request(f, { cache: "reload" }))))
    .then(() => self.skipWaiting())));

self.addEventListener("activate", e => e.waitUntil(
  caches.keys()
    .then(async ks => {
      const old = ks.filter(k => k.startsWith("training-log-") && k !== VERSION);
      await Promise.all(old.map(k => caches.delete(k)));
      await self.clients.claim();
      /* Versions 1 and 2 can't reload themselves, so do it for them. Later ones pick a safe moment (app.js). */
      if (old.some(k => k === "training-log-1" || k === "training-log-2"))
        for (const c of await self.clients.matchAll({ type: "window" })) c.navigate(c.url).catch(() => { });
    })));

self.addEventListener("fetch", e => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(VERSION).then(c =>
    c.match(e.request.mode === "navigate" ? "index.html" : e.request, { ignoreSearch: true })
      .then(hit => hit || fetch(e.request))));
});
