// Keeps the site working without a connection: files with a fixed name in their address come from the cache, pages come from the network first.
const NAME = "heatbrush-1", PAGES = ["/", "/burn", "/play"];
self.addEventListener("install", (e) => { e.waitUntil(caches.open(NAME).then((c) => c.addAll(PAGES)).then(() => self.skipWaiting())); });
self.addEventListener("activate", (e) => { e.waitUntil(caches.keys().then((all) => Promise.all(all.filter((k) => k !== NAME).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
const keep = (q, r) => { if (r.ok && r.type === "basic") { const copy = r.clone(); void caches.open(NAME).then((c) => c.put(q, copy)); } return r; };
self.addEventListener("fetch", (e) => {
  const q = e.request, u = new URL(q.url);
  if (q.method !== "GET" || u.origin !== location.origin) return;
  if (/^\/(assets|fonts)\//.test(u.pathname)) e.respondWith(caches.match(q).then((hit) => hit ?? fetch(q).then((r) => keep(q, r))));
  else if (q.mode === "navigate") e.respondWith(fetch(q).then((r) => keep(new Request(u.pathname), r)).catch(async () => (await caches.match(u.pathname)) ?? (await caches.match("/")) ?? Response.error()));
});
