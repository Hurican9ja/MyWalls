const SHELL_CACHE = "wallwidgy-pwa-v2";
const FAV_CACHE = "wallwidgy-favs-v2";
const SHELL_ASSETS = [
  "./",
  "./index.html",
  "./admin.html",
  "./app.css",
  "./app.js",
  "./admin-upload.js",
  "./manifest.webmanifest",
  "./manifest-admin.webmanifest",
  "./icon.svg",
  "./icon-192.png",
  "./icon-512.png"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(SHELL_CACHE).then((c) => c.addAll(SHELL_ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== SHELL_CACHE && k !== FAV_CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Cache / uncache only favorite preview thumbnails (never full-res or all 6,623!)
self.addEventListener("message", (event) => {
  const msg = event.data;
  if (!msg || !msg.url) return;
  if (msg.type === "CACHE_FAV") {
    caches.open(FAV_CACHE).then((cache) => {
      cache.keys().then((keys) => {
        if (keys.length >= 200) cache.delete(keys[0]);
      });
      fetch(msg.url, { mode: "cors" })
        .then((res) => { if (res && res.ok) cache.put(msg.url, res); })
        .catch(() => {});
    });
  } else if (msg.type === "UNCACHE_FAV") {
    caches.open(FAV_CACHE).then((cache) => cache.delete(msg.url)).catch(() => {});
  }
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  // Stale-while-revalidate for index.json
  if (url.hostname === "raw.githubusercontent.com" && url.pathname.endsWith("/index.json")) {
    event.respondWith(
      caches.open(SHELL_CACHE).then(async (cache) => {
        const cached = await cache.match(req);
        const net = fetch(req)
          .then((res) => { if (res && res.ok) cache.put(req, res.clone()); return res; })
          .catch(() => cached);
        return cached || net;
      })
    );
    return;
  }

  // Serve cached favorite preview offline if available
  if (url.hostname === "raw.githubusercontent.com" && url.pathname.includes("/cache/")) {
    event.respondWith(
      caches.open(FAV_CACHE).then(async (cache) => {
        const hit = await cache.match(req);
        if (hit) return hit;
        return fetch(req);
      })
    );
    return;
  }

  // Same-origin app shell
  if (url.origin === self.location.origin) {
    event.respondWith(
      caches.match(req).then((cached) => {
        const net = fetch(req)
          .then((res) => {
            if (res && res.ok) {
              const copy = res.clone();
              caches.open(SHELL_CACHE).then((c) => c.put(req, copy));
            }
            return res;
          })
          .catch(() => cached);
        return cached || net;
      })
    );
  }
});
