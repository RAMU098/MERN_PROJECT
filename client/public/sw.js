const nameOfCache = "nest-public-1";
const files = ["/offline.html", "/offline.js"];
self.addEventListener("install", (e) =>
  e.waitUntil(caches.open(nameOfCache).then((c) => c.addAll(files))),
);
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("message", (e) => {
  if (e.data === "catalogue")
    e.waitUntil(
      (async () => {
        try {
          const path = "/api/public-catalogue",
            r = await fetch(path, {
              credentials: "omit",
              redirect: "error",
              cache: "no-store",
            });
          if (r.ok && r.headers.get("X-Nest-Public") === "1")
            await (await caches.open(nameOfCache)).put(path, r);
        } catch {}
      })(),
    );
});
self.addEventListener("fetch", (e) => {
  const req = e.request,
    url = new URL(req.url);
  if (
    req.method !== "GET" ||
    url.origin !== location.origin ||
    url.pathname.startsWith("/api/")
  )
    return;
  if (files.includes(url.pathname))
    e.respondWith(caches.match(url.pathname).then((r) => r || fetch(req)));
  else if (req.mode === "navigate")
    e.respondWith(fetch(req).catch(() => caches.match("/offline.html")));
});
