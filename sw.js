// GEDO FIT service worker: offline app shell.
// Code (HTML/JS/CSS/JSON) is network-first so updates reach users right away.
// Images and fonts are cache-first since they rarely change.
const CACHE = "gedo-fit-v22";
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
  "./icons/hero-light.jpg",
  "./icons/side-dark.jpg",
  "./icons/side-light.jpg",
  "./icons/side-gold.jpg",
  "./icons/side-navy.jpg",
  "./icons/side-gedo.jpg",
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

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  const isCode = req.mode === "navigate" || /\.(js|css|html|json)$/i.test(url.pathname) || url.pathname.endsWith("/");

  if (isCode) {
    e.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(req.mode === "navigate" ? "./index.html" : req, copy));
          }
          return res;
        })
        .catch(() =>
          caches.match(req, { ignoreSearch: true })
            .then((hit) => hit || caches.match("./index.html", { ignoreSearch: true }))
        )
    );
    return;
  }

  e.respondWith(
    caches.match(req, { ignoreSearch: true }).then((hit) => {
      if (hit) return hit;
      return fetch(req).then((res) => {
        if (res.ok) {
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
