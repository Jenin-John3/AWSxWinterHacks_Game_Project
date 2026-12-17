// CACHE and CORE are injected by scripts/offline-build.js.
// Only static game files are cached. No room codes, sockets, pose data or requests
// to /health ever enter storage.
self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      await cache.addAll(CORE.map((p) => new Request(p, { cache: "reload" })));
      // Let open games finish using the files they started with.
    })(),
  );
});
self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys())
        if (key.startsWith("whiteout-") && key !== CACHE)
          await caches.delete(key);
      await self.clients.claim();
    })(),
  );
});
self.addEventListener("fetch", (event) => {
  const r = event.request,
    u = new URL(r.url);
  if (
    r.method !== "GET" ||
    u.origin !== location.origin ||
    !CORE.includes(u.pathname)
  )
    return;
  // A network-first navigation picks up the newest HTML, even for installed copies.
  event.respondWith(
    (async () => {
      const cached = await caches.match(u.pathname, { cacheName: CACHE });
      if (r.mode === "navigate") {
        try {
          const response = await fetch(r);
          if (response.ok || !cached) return response;
        } catch (e) {
          if (!cached) throw e;
        }
      }
      return cached || fetch(r);
    })(),
  );
});
