// Offline support.
// The page itself: network first (so updates show right away), saved copy when offline.
// Icons and other files: saved copy first, refreshed in the background.
const CACHE = "nextpay-v5";
const FILES = ["./", "index.html", "manifest.webmanifest", "icon-180.png", "icon-192.png", "icon-512.png"];
const fresh = r => fetch(new Request(r, { cache: "no-cache" }));
const keyOf = req => { const u = new URL(req.url); u.search = ""; return u.href; };

self.addEventListener("install", e => {
  e.waitUntil(
    caches.open(CACHE)
      .then(c => Promise.all(FILES.map(f => fresh(f).then(r => r.ok && c.put(new URL(f, self.registration.scope).href, r)))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET" || !req.url.startsWith(self.location.origin)) return;
  const key = keyOf(req);
  if (req.mode === "navigate") {
    e.respondWith(
      caches.open(CACHE).then(c =>
        fresh(req.url)
          .then(r => { if (r.ok) c.put(key, r.clone()); return r; })
          .catch(async () => (await c.match(key)) || (await c.match(new URL("./", self.registration.scope).href)))
      )
    );
    return;
  }
  e.respondWith(
    caches.open(CACHE).then(async c => {
      const hit = await c.match(key);
      const net = fresh(req.url).then(r => { if (r.ok) c.put(key, r.clone()); return r; }).catch(() => hit);
      return hit || net;
    })
  );
});
