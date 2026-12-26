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
  if (event.request.mode === "navigate") {
    event.respondWith(
      (async () => {
        try {
          const response = await fetch(event.request, { cache: "no-store" });
          if (response.ok) return response;
        } catch {
          /* fall back to the installed shell */
        }
        return (
          (await (await caches.open(version)).match(path)) || Response.error()
        );
      })(),
    );
    return;
  }
  event.respondWith(
    (async () =>
      (await (await caches.open(version)).match(path)) ||
      fetch(event.request))(),
  );
});
self.addEventListener("push", (event) =>
  event.waitUntil(
    self.registration.showNotification("Nexus", {
      body:
        event.data?.text() === "Test notification"
          ? "Notifications are working."
          : "You have a reminder. Open Nexus to review your day.",
      icon: "/nexus-fold-contrast-192.png",
    }),
  ),
);
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients
      .matchAll({ type: "window" })
      .then((windows) =>
        windows.length ? windows[0].focus() : self.clients.openWindow("/"),
      ),
  );
});
