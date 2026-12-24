// Keeps the site working without a connection: files with a fixed name in their address come from the cache, pages come from the network first.
// A visitor can also keep the whole site, see src/site/offline.ts. That copy is complete, so it is asked before the odd pages kept on the way.
const NAME = "heatbrush-1", COPY = "heatbrush-copy-", PAGES = ["/", "/burn", "/play"], ANY = { ignoreVary: true };
self.addEventListener("install", (e) => { e.waitUntil(caches.open(NAME).then((c) => c.addAll(PAGES)).then(() => self.skipWaiting())); });
self.addEventListener("activate", (e) => { e.waitUntil(caches.keys().then((all) => Promise.all(all.filter((k) => k !== NAME && !k.startsWith(COPY)).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
const keep = (q, r) => { if (r.ok && r.type === "basic") { const copy = r.clone(); void caches.open(NAME).then((c) => c.put(q, copy)); } return r; };
const stored = async (path) => { for (const k of await caches.keys()) if (k.startsWith(COPY)) { const c = await caches.open(k), hit = (await c.match("/offline.json")) && (await c.match(path, ANY)); if (hit) return hit; } return caches.match(path, ANY); };
self.addEventListener("fetch", (e) => {
  const q = e.request, u = new URL(q.url);
  if (q.method !== "GET" || u.origin !== location.origin) return;
  if (/^\/(assets|fonts)\//.test(u.pathname)) e.respondWith(caches.match(q, ANY).then((hit) => hit ?? fetch(q).then((r) => keep(q, r))));
  else if (q.mode === "navigate") e.respondWith(fetch(q).then((r) => keep(new Request(u.pathname), r)).catch(async () => (await stored(u.pathname)) ?? (await stored("/")) ?? Response.error()));
  else e.respondWith(fetch(q).catch(async () => (await stored(u.pathname)) ?? Response.error()));
});
