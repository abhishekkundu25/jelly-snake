// Keeps the whole game for when there is no net. The page itself is asked for anew each time, so that a new version is
// seen at once, but not waited for longer than PATIENCE. Everything else has its version in its name.
const prefix = "jelly-snake:" + self.registration.scope + ":";
const version = prefix + "VERSION";
const files = ["FILES"];
const PATIENCE = 2500;

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(version)
    .then((cache) => cache.addAll(files.map((path) => new Request(path, { cache: "no-cache" }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(caches.keys()
    .then((names) => Promise.all(names.filter((name) => name.startsWith(prefix) && name !== version).map((name) => caches.delete(name))))
    .then(() => self.clients.claim()));
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET" || !request.url.startsWith(self.registration.scope)) return;
  event.respondWith((async () => {
    const cache = await caches.open(version), isPage = request.mode === "navigate";
    const kept = await cache.match(isPage ? "./" : request, { ignoreVary: true, ignoreSearch: isPage });
    if (!isPage) return kept || fetch(request);
    const fresh = fetch(request, { cache: "no-cache" }).then((answer) => (answer.ok ? answer : Promise.reject(answer)));
    if (!kept) return fresh.catch((answer) => (answer instanceof Response ? answer : Response.error()));
    fresh.catch(() => {});
    return Promise.race([fresh, new Promise((done) => setTimeout(done, PATIENCE, kept))]).catch(() => kept);
  })());
});
