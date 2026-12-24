import { calm } from "../app/dom";

/** Keeps the whole site in the browser, so every page and the tool work without internet. public/sw.js reads from it. */
const LIST = "/offline.json", PREFIX = "heatbrush-copy-";
interface List { build: string; bytes: number; files: string[] }
const list = async (): Promise<List> => { const r = await fetch(LIST, { cache: "no-store" }); if (!r.ok) throw new Error("no list"); return r.json() as Promise<List>; };
const copies = async () => (await caches.keys()).filter((k) => k.startsWith(PREFIX));
/** The build of the finished copy, if there is one. The list goes in last, so half a copy never counts. */
const kept = async (): Promise<string | undefined> => { for (const k of await copies()) if (await (await caches.open(k)).match(LIST)) return k.slice(PREFIX.length); return undefined; };

async function keep(l: List, tell: (done: number) => void = () => {}): Promise<void> {
  await navigator.serviceWorker.ready;
  const to = await caches.open(PREFIX + l.build), left = [...l.files]; let done = 0;
  await Promise.all(Array.from({ length: 6 }, async () => {
    for (let f = left.shift(); f; f = left.shift()) {
      // What is saved already stays, so a broken download goes on where it stopped.
      if (!(await to.match(f))) { const r = await fetch(f, { cache: /^\/(assets|fonts)\//.test(f) ? "default" : "no-cache" }); if (!r.ok || r.redirected) throw new Error(f); await to.put(f, r); }
      tell(++done);
    }
  }));
  await to.put(LIST, new Response(JSON.stringify(l), { headers: { "content-type": "application/json" } }));
  for (const k of await copies()) if (k !== PREFIX + l.build) await caches.delete(k);
}

/** On a later visit with internet, an old copy is replaced by the current site. */
export async function freshen(): Promise<void> {
  try { const have = await kept(); if (!have || !navigator.onLine) return; const l = await list(); if (l.build !== have) await keep(l); } catch { /* the old copy stays */ }
}

export function start(): void {
  const save = document.getElementById("offline-save") as HTMLButtonElement, drop = document.getElementById("offline-drop") as HTMLButtonElement, say = document.getElementById("offline-say")!;
  const show = async () => { const on = !!(await kept()); save.hidden = on; drop.hidden = !on; if (on) say.textContent = "Saved. This site now opens in this browser without internet."; };
  if (!("serviceWorker" in navigator) || !("caches" in window)) { save.disabled = true; say.textContent = "This browser cannot keep a copy. A private window often cannot either."; return; }
  void show();
  void list().then((l) => { if (!save.hidden) save.textContent = `Keep a copy on this device (${Math.round(l.bytes / 1e6)} MB)`; }).catch(() => {});
  save.addEventListener("click", async () => {
    save.disabled = true; say.textContent = "Saving…";
    try {
      const l = await list(); await keep(l, (n) => { if (!calm() || n === l.files.length) say.textContent = `Saving, ${Math.round((100 * n) / l.files.length)}% done.`; });
      void navigator.storage?.persist?.(); await show(); drop.focus();
    } catch { say.textContent = "Not everything could be saved. Check your connection and the free space, then press the button again. It goes on where it stopped."; }
    save.disabled = false;
  });
  drop.addEventListener("click", async () => { for (const k of await copies()) await caches.delete(k); say.textContent = "Removed."; await show(); save.focus(); });
}
