/* global version, assets */
self.addEventListener("install", (event) =>
  event.waitUntil(
    (async () => {
      const cache = await caches.open(version);
      await Promise.all(
        assets.map(async (path) => {
          const response = await fetch(path, {
            cache: "reload",
            redirect: "error",
          });
          if (
            !response.ok ||
            (!path.endsWith(".html") &&
              response.headers.get("content-type")?.includes("text/html"))
          )
            throw Error("Missing asset " + path);
          await cache.put(path, response);
        }),
      );
      await self.skipWaiting();
    })(),
  ),
);
self.addEventListener("activate", (event) =>
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys())
        if (key.startsWith("aster-shell-") && key !== version)
          await caches.delete(key);
      await self.clients.claim();
    })(),
  ),
);
self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin || event.request.method !== "GET")
    return;
  const path = url.pathname === "/" ? "/index.html" : url.pathname;
  if (!assets.includes(path)) return;
  event.respondWith(
    (async () =>
      (await (await caches.open(version)).match(path)) ||
      fetch(event.request))(),
  );
});
