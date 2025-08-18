const CACHE = "llm-cache-v1";
const CORE = ["/", "/index.html", "/manifest.webmanifest"];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(CORE)));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);

  // Never cache auth routes
  if (url.pathname.startsWith("/api/auth")) {
    event.respondWith(fetch(event.request));
    return;
  }

  // API: network-first
  if (url.pathname.startsWith("/api/")) {
    event.respondWith(
      fetch(event.request)
        .then((res) => {
          const resClone = res.clone();
          caches.open(CACHE).then((c) => c.put(event.request, resClone));
          return res;
        })
        .catch(() => caches.match(event.request))
    );
    return;
  }

  // Static: stale-while-revalidate
  event.respondWith(
    caches.match(event.request).then((cached) => {
      const fetchPromise = fetch(event.request).then((res) => {
        caches.open(CACHE).then((c) => c.put(event.request, res.clone()));
        return res;
      });
      return cached || fetchPromise;
    })
  );
});

// Background Sync (stub)
self.addEventListener("sync", (event) => {
  if (event.tag === "sync-settings") {
    event.waitUntil(Promise.resolve());
  }
});
