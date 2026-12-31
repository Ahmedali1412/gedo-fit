// GEDO FIT service worker: offline app shell, network-first pages, cache-first assets.
const CACHE = "gedo-fit-v19";
const ASSETS = [
  "./",
  "./index.html",
  "./css/styles.css",
  "./js/app.js",
  "./js/sw-register.js",
  "./manifest.json",
  "./icons/icon-192-v2.png",
  "./icons/icon-512-v2.png",
  "./icons/hero-dark.jpg",
  "./icons/hero-gedo.jpg",
  "./icons/hero-navy.jpg",
  "./icons/hero-gold.jpg",
  "./icons/side-dark.jpg",
  "./icons/side-light.jpg",
  "./icons/side-gold.jpg",
  "./icons/side-navy.jpg",
  "./icons/side-gedo.jpg",
  "./icons/hero-light.jpg",
  "./icons/icon-maskable-512.png",
  "./fonts/Cairo-Variable.ttf"
];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;

  // Pages: network first, so new versions of index.html reach users; fall back to cache offline.
  if (req.mode === "navigate") {
    e.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put("./index.html", copy));
          return res;
        })
        .catch(() => caches.match("./index.html", { ignoreSearch: true }))
    );
    return;
  }

  // Everything else (icons, fonts, scripts): cache first, then network.
  e.respondWith(
    caches.match(req, { ignoreSearch: true }).then((hit) => {
      if (hit) return hit;
      return fetch(req).then((res) => {
        if (res.ok && new URL(req.url).origin === self.location.origin) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy));
        }
        return res;
      });
    })
  );
});

// Tapping the timer notification opens (or focuses) the app.
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
      for (const client of list) {
        if ("focus" in client) return client.focus();
      }
      return self.clients.openWindow("./");
    })
  );
});
