/* Bump VERSION with every release: phones pick the new files up on their next launch. */
const VERSION = "training-log-2";
const FILES = ["./", "index.html", "app.css", "core.js", "charts.js", "app.js", "manifest.webmanifest",
  "fonts/fraunces.woff2", "fonts/manrope.woff2", "icons/icon-180.png", "icons/icon-192.png", "icons/icon-512.png"];

self.addEventListener("install", e => e.waitUntil(
  caches.open(VERSION)
    .then(c => c.addAll(FILES.map(f => new Request(f, { cache: "reload" }))))
    .then(() => self.skipWaiting())));

self.addEventListener("activate", e => e.waitUntil(
  caches.keys()
    .then(ks => Promise.all(ks.filter(k => k.startsWith("training-log-") && k !== VERSION).map(k => caches.delete(k))))
    .then(() => self.clients.claim())));

self.addEventListener("fetch", e => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(VERSION).then(c =>
    c.match(e.request.mode === "navigate" ? "index.html" : e.request, { ignoreSearch: true })
      .then(hit => hit || fetch(e.request))));
});
