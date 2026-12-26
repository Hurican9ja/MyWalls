const SHELL_CACHE = "mywalls-pwa-v108";
const DATA_CACHE = "mywalls-data-v1";
const FAV_CACHE = "mywalls-favs-v2";
const _cachePromises = Object.create(null);
const openCache = (name) => _cachePromises[name] || (_cachePromises[name] = caches.open(name));
const SHARE_DB = "mywalls-share";
const SHARE_STORE = "files";
const THUMB_HOSTS = new Set([
  "raw.githubusercontent.com",
  "mywalls-thumbs-mobile.pages.dev",
  "mywalls-thumbs-pc.pages.dev"
]);
const SHELL_ASSETS = [
  "./",
  "./index.html",
  "./admin.html",
  "./app.css?v=108",
  "./app.js?v=108",
  "./admin-upload.js?v=89",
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
    openCache(SHELL_CACHE).then((c) => c.addAll(SHELL_ASSETS))
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== SHELL_CACHE && k !== DATA_CACHE && k !== FAV_CACHE).map((k) => caches.delete(k))))
      .then(() => {
        for (const k of Object.keys(_cachePromises)) {
          if (k !== SHELL_CACHE && k !== DATA_CACHE && k !== FAV_CACHE) delete _cachePromises[k];
        }
        return self.clients.claim();
      })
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
    delete _cachePromises[FAV_CACHE];
    event.waitUntil(caches.delete(FAV_CACHE).catch(() => {}));
    return;
  }
  if (!msg.url) return;
  if (msg.type === "CACHE_FAV") {
    event.waitUntil(
      openCache(FAV_CACHE).then(async (cache) => {
        const existing = await cache.match(msg.url);
        if (existing) return;
        const keys = await cache.keys();
        if (keys.length >= 200) await cache.delete(keys[0]);
        try {
          const res = await fetch(msg.url, { mode: "cors" });
          if (res && res.ok) await cache.put(msg.url, res);
        } catch {}
      })
    );
  } else if (msg.type === "UNCACHE_FAV") {
    event.waitUntil(openCache(FAV_CACHE).then((cache) => cache.delete(msg.url)).catch(() => {}));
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

  const isThumbHost = THUMB_HOSTS.has(url.hostname);

  // Stale-while-revalidate for index-lite.json / index.json in persistent DATA_CACHE
  if (isThumbHost && (url.pathname.endsWith("/index-lite.json") || url.pathname.endsWith("/index.json"))) {
    const netPromise = openCache(DATA_CACHE).then((cache) =>
      fetch(req)
        .then((res) => { if (res && res.ok) cache.put(req, res.clone()); return res; })
        .catch(() => null)
    );
    event.waitUntil(netPromise);
    event.respondWith(
      openCache(DATA_CACHE).then(async (cache) => {
        const cached = await cache.match(req);
        if (cached) return cached;
        return (await netPromise) || Response.error();
      })
    );
    return;
  }

  // Cache-first for hearted preview thumbnails (Cloudflare Pages CDN + GitHub Raw fallback)
  if (isThumbHost && url.pathname.includes("/cache/")) {
    event.respondWith(
      openCache(FAV_CACHE).then(async (cache) => {
        const hit = await cache.match(req);
        if (hit) return hit;
        return fetch(req);
      })
    );
    return;
  }

  // Same-origin app shell:
  // - Cache-first for versioned assets (?v=...) and static icons (instant repeat loads; version bump busts cache)
  // - Network-first for HTML navigations & unversioned files so updates always land cleanly
  if (url.origin === self.location.origin) {
    const isNav = req.mode === "navigate" || url.pathname.endsWith(".html") || url.pathname.endsWith("/");
    const isImmutableShell =
      (url.searchParams.has("v") && /\.(css|js|json)$/.test(url.pathname)) ||
      /\.(svg|png|webp|ico)$/.test(url.pathname);
    if (isImmutableShell && !isNav) {
      event.respondWith(
        openCache(SHELL_CACHE).then(async (cache) => {
          const hit = await cache.match(req);
          if (hit) return hit;
          const res = await fetch(req);
          if (res && res.ok) event.waitUntil(cache.put(req, res.clone()));
          return res;
        })
      );
      return;
    }
    const cacheKey = isNav ? new Request(url.origin + url.pathname) : req;
    event.respondWith(
      fetch(req, { cache: "no-store" })
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            event.waitUntil(openCache(SHELL_CACHE).then((c) => c.put(cacheKey, copy)));
          }
          return res;
        })
        .catch(() => caches.match(cacheKey, { ignoreSearch: isNav }).then((hit) => hit || caches.match("./index.html")))
    );
  }
});
