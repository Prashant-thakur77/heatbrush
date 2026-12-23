import type { ProfileIndex } from "../core/profile";

/** Shades other people measured on real plates. Until somebody shares one, it says so. */
export async function community(box: HTMLElement, use: (p: unknown) => void): Promise<void> {
  const text = (t: string, bad = false) => Object.assign(document.createElement("p"), { className: bad ? "status bad" : "note", textContent: t });
  let list: ProfileIndex["profiles"] = [];
  try { const got = (await (await fetch("./profiles/index.json")).json()) as ProfileIndex; list = got.profiles.filter((p) => /^[a-z0-9][a-z0-9-]*\.json$/.test(p.file)); } catch { return; }
  const title = Object.assign(document.createElement("h3"), { textContent: "Community shades" });
  if (!list.length) {
    const p = text("Empty so far. Nobody has printed the test plate yet. "), a = Object.assign(document.createElement("a"), { href: "./testers", textContent: "Yours could be the first" });
    p.append(a, "."); box.replaceChildren(title, p); return;
  }
  const label = Object.assign(document.createElement("label"), { htmlFor: "shades", textContent: "Filament" }), pick = Object.assign(document.createElement("select"), { id: "shades" });
  pick.append(...list.map((p, i) => new Option(`${p.brand} ${p.product}, ${p.colour}`, String(i))));
  const go = Object.assign(document.createElement("button"), { type: "button", className: "soft", textContent: "Use these shades" }), row = Object.assign(document.createElement("div"), { className: "row" }), said = text("");
  go.addEventListener("click", async () => {
    const p = list[Number(pick.value)];
    try { const r = await fetch(`./profiles/${p.file}`); if (!r.ok) throw new Error("These shades could not be loaded. Try again."); use(await r.json()); said.className = "note"; said.textContent = "Measured on someone else's printer. Your spool may differ a little."; }
    catch (e) { said.className = "status bad"; said.textContent = (e as Error).message; }
  });
  row.append(label, pick, go); box.replaceChildren(title, row, said);
}
