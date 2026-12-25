const SHELL_CACHE = "mywalls-pwa-v39";
const FAV_CACHE = "mywalls-favs-v2";
const SHELL_ASSETS = [
  "./",
  "./index.html",
  "./admin.html",
  "./app.css?v=39",
  "./app.js?v=39",
  "./admin-upload.js?v=39",
  "./manifest.webmanifest",
  "./manifest-admin.webmanifest",
  "./icon.svg",
  "./icon-192.png",
  "./icon-512.png",
  "./apple-touch-icon.png"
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

// Cache / uncache / clear favorite preview thumbnails (capped at 200)
self.addEventListener("message", (event) => {
  const msg = event.data;
  if (!msg || !msg.type) return;
  if (msg.type === "CLEAR_FAVS") {
    caches.delete(FAV_CACHE).catch(() => {});
    return;
  }
  if (!msg.url) return;
  if (msg.type === "CACHE_FAV") {
    caches.open(FAV_CACHE).then(async (cache) => {
      const existing = await cache.match(msg.url);
      if (existing) return;
      const keys = await cache.keys();
      if (keys.length >= 200) await cache.delete(keys[0]);
      try {
        const res = await fetch(msg.url, { mode: "cors" });
        if (res && res.ok) await cache.put(msg.url, res);
      } catch {}
    });
  } else if (msg.type === "UNCACHE_FAV") {
    caches.open(FAV_CACHE).then((cache) => cache.delete(msg.url)).catch(() => {});
  }
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  // Stale-while-revalidate for index-lite.json / index.json: instant load + background refresh
  if (url.hostname === "raw.githubusercontent.com" && (url.pathname.endsWith("/index-lite.json") || url.pathname.endsWith("/index.json"))) {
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

  // Cache-first for hearted preview thumbnails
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

  // Network-first for same-origin app shell so updates always land on first refresh
  // Normalize HTML navigation cache keys so deep links (?c=pc&w=...) work offline without bloating cache
  if (url.origin === self.location.origin) {
    const isNav = req.mode === "navigate" || url.pathname.endsWith(".html") || url.pathname.endsWith("/");
    const cacheKey = isNav ? new Request(url.origin + url.pathname) : req;
    event.respondWith(
      fetch(req, { cache: "no-store" })
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(SHELL_CACHE).then((c) => c.put(cacheKey, copy));
          }
          return res;
        })
        .catch(() => caches.match(cacheKey, { ignoreSearch: isNav }).then((hit) => hit || caches.match("./index.html")))
    );
  }
});
