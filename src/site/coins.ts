import { artTone, paintRows, type Tone } from "./rows";
import { found } from "./sound";
import { hand } from "./hand-over";

/** Eight wooden coins, one for each thing to try on the site. */
export interface Coin { key: string; name: string; got: string; hint: string; paint: string; page: string }
export const COINS: Coin[] = [
  { key: "hand", name: "The hand", got: "You burned the wood yourself.", hint: "Drag across the plate at the top of the home page.", paint: "#ff93a9", page: "./#hero" },
  { key: "snail", name: "The snail", got: "You burned as slowly as it goes.", hint: "On the home page, pull the speed all the way down.", paint: "#12806a", page: "./#slow" },
  { key: "hare", name: "The hare", got: "You burned as fast as it goes.", hint: "On the home page, push the speed all the way up.", paint: "#ffb52e", page: "./#slow" },
  { key: "spool", name: "The spool", got: "You watched the whole swap.", hint: "On the home page, follow the four heads until the picture is burned.", paint: "#2f62f2", page: "./#swap" },
  { key: "dog", name: "The dog", got: "You compared both plans.", hint: "On the home page, slide the split across the dog, end to end.", paint: "#ff93a9", page: "./#heat" },
  { key: "owl", name: "The owl", got: "You tried to sneak a bad file past it.", hint: "On the home page, break a file and show it to the owl.", paint: "#ffb52e", page: "./#owl" },
  { key: "head", name: "The hot head", got: "You burned a name.", hint: "On the home page, write a name and burn it.", paint: "#2f62f2", page: "./#you" },
  { key: "moth", name: "The moth", got: "You have an eye for browns.", hint: "Score 75 or more in the shade game.", paint: "#12806a", page: "./play#shade" },
];
const KEY = "heatbrush-coins";
let have = new Set<string>();
try { have = new Set((localStorage.getItem(KEY) ?? "").split(",").filter((k) => COINS.some((c) => c.key === k))); } catch { /* private window: coins last for this page */ }
export const owned = () => have;
const watchers = new Set<(key: string) => void>();
export const onCoin = (f: (key: string) => void) => { watchers.add(f); };

export function win(key: string): void {
  if (have.has(key)) return;
  have.add(key);
  try { localStorage.setItem(KEY, [...have].join()); } catch { /* private window */ }
  for (const w of watchers) w(key);
  void toast(COINS.find((c) => c.key === key)!);
}

const tones = new Map<string, Promise<Tone>>();
const tone = (k: string) => { let t = tones.get(k); if (!t) tones.set(k, t = artTone(k, 30, 150)); return t; };

/** A turned wooden coin with a painted rim. Until you win it, it asks. */
export async function drawCoin(c: HTMLCanvasElement, size: number, coin: Coin, burned: boolean): Promise<void> {
  c.width = c.height = size; const g = c.getContext("2d")!, m = size / 2, disc = (r: number, colour: string) => { g.fillStyle = colour; g.beginPath(); g.arc(m, m, r, 0, 7); g.fill(); };
  disc(m, coin.paint); disc(m * 0.89, "#d3b98e");
  g.strokeStyle = "#b7996b"; g.lineWidth = Math.max(1, size * 0.006); for (const r of [0.8, 0.64, 0.5, 0.33, 0.18]) { g.beginPath(); g.ellipse(m, m, m * r, m * r * 0.985, 0.3, 0, 7); g.stroke(); }
  if (!burned) { await document.fonts.load("880 40px Archivo").catch(() => []); g.fillStyle = "#8d7044"; g.font = `880 ${size * 0.6}px Archivo, sans-serif`; g.textAlign = "center"; g.fillText("?", m, m + size * 0.215); return; }
  const art = document.createElement("canvas"); art.width = art.height = Math.round(size * 0.86); paintRows(art, await tone(coin.key), { colour: "#4f371f" });
  g.save(); g.beginPath(); g.arc(m, m, m * 0.86, 0, 7); g.clip(); g.drawImage(art, m - art.width / 2, m - art.width / 2); g.restore();
}

let box: HTMLElement | undefined, timer = 0;
async function toast(coin: Coin): Promise<void> {
  if (!box) { box = document.createElement("div"); box.className = "toast"; box.setAttribute("role", "status"); document.body.append(box); }
  const c = document.createElement("canvas"), t = document.createElement("p"), n = COINS.length - have.size;
  await drawCoin(c, 180, coin, true);
  t.innerHTML = `<strong>${coin.name} is yours</strong><span>${coin.got} ${n ? `${have.size} of ${COINS.length} coins. They land at the bottom of every page.` : "That is all eight. Something is waiting at the bottom of the page."}</span>`;
  box.replaceChildren(c, t); box.classList.remove("in"); void box.offsetWidth; box.classList.add("in"); found();
  clearTimeout(timer); timer = window.setTimeout(() => box!.classList.remove("in"), 5200);
}

/** The prize: all eight coins as one picture, ready for the burn page. */
export async function burnTheSet(): Promise<void> {
  const S = 900, c = document.createElement("canvas"); c.width = c.height = S; const g = c.getContext("2d")!;
  g.fillStyle = "#fff"; g.fillRect(0, 0, S, S);
  const files = import.meta.glob<string>("../../art/*.svg", { query: "?raw", import: "default" });
  for (const [i, coin] of COINS.entries()) {
    const n = i < 4 ? i : i + 1, im = new Image(); im.src = "data:image/svg+xml," + encodeURIComponent(await files[`../../art/${coin.key}.svg`]()); await im.decode();
    g.drawImage(im, 12 + (n % 3) * 296, 12 + Math.floor(n / 3) * 296, 284, 284);
  }
  g.fillStyle = "#111"; const x = 356, y = 350; for (let r = 0; r < 7; r++) { const h = 9 + r * 2.4, q = y + r * 29; if (r === 3) g.fillRect(x, q, 190, h); else { g.fillRect(x, q, 62, h); g.fillRect(x + 108, q, 62, h); } }
  hand(c, "The set of eight", "line");
}
