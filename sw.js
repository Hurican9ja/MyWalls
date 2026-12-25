const SHELL_CACHE = "mywalls-pwa-v41";
const FAV_CACHE = "mywalls-favs-v2";
const SHARE_DB = "mywalls-share";
const SHARE_STORE = "files";
const SHELL_ASSETS = [
  "./",
  "./index.html",
  "./admin.html",
  "./app.css?v=41",
  "./app.js?v=41",
  "./admin-upload.js?v=41",
  "./manifest.webmanifest",
  "./manifest-admin.webmanifest",
  "./icon.svg",
  "./icon-192.png",
  "./icon-512.png",
  "./apple-touch-icon.png"
];

function saveSharedFiles(files) {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(SHARE_DB, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(SHARE_STORE)) req.result.createObjectStore(SHARE_STORE);
    };
    req.onsuccess = () => {
      const db = req.result;
      const tx = db.transaction(SHARE_STORE, "readwrite");
      const store = tx.objectStore(SHARE_STORE);
      store.clear();
      files.forEach((f, i) => store.put(f, `shared-${i}`));
      tx.oncomplete = () => { db.close(); resolve(); };
      tx.onerror = () => { db.close(); reject(tx.error); };
    };
    req.onerror = () => reject(req.error);
  });
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(SHELL_CACHE).then((c) => c.addAll(SHELL_ASSETS))
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== SHELL_CACHE && k !== FAV_CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Cache / uncache / clear favorite preview thumbnails + allow client-initiated skipWaiting update
self.addEventListener("message", (event) => {
  const msg = event.data;
  if (!msg || !msg.type) return;
  if (msg.type === "SKIP_WAITING") {
    self.skipWaiting();
    return;
  }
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
  const url = new URL(req.url);

  // Android Web Share Target (Admin): intercept shared images and pass to admin.html via IndexedDB
  if (req.method === "POST" && url.origin === self.location.origin && url.pathname.endsWith("/upload-share")) {
    event.respondWith((async () => {
      try {
        const form = await req.formData();
        const files = form.getAll("media").filter((x) => x && typeof x === "object" && x.size > 0);
        if (files.length) await saveSharedFiles(files);
      } catch {}
      return Response.redirect("./admin.html?shared=1", 303);
    })());
    return;
  }

  if (req.method !== "GET") return;

  const isThumbHost = url.hostname === "raw.githubusercontent.com" || url.hostname.endsWith(".pages.dev");

  // Stale-while-revalidate for index-lite.json / index.json: instant load + background refresh
  if (isThumbHost && (url.pathname.endsWith("/index-lite.json") || url.pathname.endsWith("/index.json"))) {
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

  // Cache-first for hearted preview thumbnails (Cloudflare Pages CDN + GitHub Raw fallback)
  if (isThumbHost && url.pathname.includes("/cache/")) {
    event.respondWith(
      caches.open(FAV_CACHE).then(async (cache) => {
        const hit = await cache.match(req);
        if (hit) return hit;
        return fetch(req);
      })
    );
    return;
  }

  // Network-first for same-origin app shell so updates always land cleanly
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
