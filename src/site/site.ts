import "./site.css";
import { calm } from "../app/dom";
import { burnTheSet, COINS, onCoin, owned } from "./coins";
import { showFilm } from "./film";
import { showVote } from "./vote";
import { hold } from "./scroll";
import { clack, hiss, isOn, turn } from "./sound";
import { startYard } from "./yard";
import { drawnTone, fit, paintRows, run, startArt, type Tone } from "./rows";

const $$ = <T extends Element = HTMLElement>(s: string) => [...document.querySelectorAll<T>(s)];
const one = <T extends Element = HTMLElement>(s: string) => document.querySelector<T>(s)!;

// The mark draws itself once per visit, not on every page.
try { if (!sessionStorage.getItem("heatbrush-hello")) { sessionStorage.setItem("heatbrush-hello", "1"); const h = document.documentElement; h.classList.add("hello"); setTimeout(() => h.classList.remove("hello"), 1600); } } catch { /* storage is off: the still mark is fine */ }

showVote();

// Header: leaves on the way down, comes back on the way up, turns light over dark parts.
const top = one(".top"), dark = $$(".on-deep"), grounds = $$("main .ch, main > section, .text > section, .foot").map((el) => ({ el, bg: getComputedStyle(el).backgroundColor })).filter((g) => g.bg !== "rgba(0, 0, 0, 0)");
let under = "";
let was = scrollY;
const header = () => {
  const y = scrollY;
  if (Math.abs(y - was) > 6 || y < 80) { top.classList.toggle("away", y > was && y > 160 && !top.contains(document.activeElement)); was = y; }
  top.classList.toggle("solid", y > 40);
  const g = grounds.find(({ el }) => { const r = el.getBoundingClientRect(); return r.top < 34 && r.bottom > 34; })?.bg ?? ""; if (g !== under) { under = g; top.style.setProperty("--under", g || "var(--ground)"); }
  top.classList.toggle("dark", dark.some((d) => { const r = d.getBoundingClientRect(); return r.top < 34 && r.bottom > 34; }));
};
addEventListener("scroll", header, { passive: true }); addEventListener("load", header); header();
top.addEventListener("focusin", () => top.classList.remove("away"));

const menu = one<HTMLDialogElement>(".menu");
one(".menu-open").addEventListener("click", () => { menu.showModal(); hold(true); });
menu.addEventListener("close", () => hold(false));

const sounds = $$<HTMLButtonElement>(".sound"), tellSound = () => { for (const b of sounds) b.setAttribute("aria-pressed", String(isOn())); }; tellSound();
for (const b of sounds) b.addEventListener("click", () => { turn(!isOn()); tellSound(); });
addEventListener("click", (e) => { if ((e.target as Element).closest?.("a, button")) clack(0.35, 1.5); });
one(".menu-shut").addEventListener("click", () => menu.close());
menu.addEventListener("click", (e) => { const a = (e.target as Element).closest("a"); if (a && a.pathname === location.pathname) menu.close(); });
// The film opens on this page. Without a connection, or with a key held down, it stays a plain link to YouTube.
for (const a of $$<HTMLAnchorElement>("a[data-film]")) a.addEventListener("click", (e) => { if (!navigator.onLine || e.ctrlKey || e.metaKey || e.shiftKey) return; e.preventDefault(); showFilm(a); });
// The next page slides over the open menu. It is closed again for anyone who comes back.
addEventListener("pagehide", () => { if (menu.open) menu.close(); });

// A finger that scrolls past a slider must not change it. The old value comes back when the touch turns into a scroll.
let kept: { el: HTMLInputElement; value: string; x: number; y: number } | undefined;
const giveBack = () => { if (!kept) return; const { el, value } = kept; kept = undefined; const back = () => { if (el.value !== value) { el.value = value; el.dispatchEvent(new Event("input", { bubbles: true })); } }; back(); setTimeout(back, 60); };
window.addEventListener("pointerdown", (e) => { const el = e.target as HTMLInputElement; kept = e.pointerType === "touch" && el.matches?.("input[type=range]:not([aria-orientation=vertical])") ? { el, value: el.value, x: e.clientX, y: e.clientY } : undefined; }, true);
window.addEventListener("pointermove", (e) => { if (!kept) return; const dx = Math.abs(e.clientX - kept.x), dy = Math.abs(e.clientY - kept.y); if (dy > 8 && dy > dx) giveBack(); else if (dx > 8) kept = undefined; }, true);
addEventListener("pointercancel", giveBack, true); addEventListener("pointerup", () => { kept = undefined; }, true);

// Big headlines are drawn in rows the first time they are seen.
if (!calm()) {
  const seen = new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting) { seen.unobserve(e.target); e.target.classList.remove("wait"); e.target.classList.add("draw"); } }, { rootMargin: "0px 0px 25% 0px" });
  for (const h of $$("main h2, .foot-line")) if (h.getBoundingClientRect().top > innerHeight) { h.classList.add("wait"); seen.observe(h); }
}
startArt();

// Headlines heat up under the pointer and cool down again.
if (!document.body.classList.contains("tool")) {
  for (const h of $$("main h1:not(.hide), main h2, .foot-line")) {
    const walk = (n: Node): void => { for (const k of [...n.childNodes]) if (k.nodeType === 3) { const f = document.createDocumentFragment(); for (const ch of k.textContent!) if (ch.trim()) { const i = document.createElement("span"); i.className = "l"; i.textContent = ch; f.append(i); } else f.append(ch); k.replaceWith(f); } else walk(k); };
    h.setAttribute("aria-label", h.textContent!.trim()); if (h.tagName === "P") h.setAttribute("role", "text"); walk(h);
    const heat = (l: Element) => { l.classList.add("lit"); setTimeout(() => l.classList.remove("lit"), 90); };
    h.addEventListener("pointermove", (e) => { const l = (e.target as Element).closest(".l"); if (l) heat(l); });
    h.addEventListener("pointerdown", () => { [...h.querySelectorAll(".l")].forEach((l, i) => setTimeout(() => heat(l), i * 22)); });
  }
}

// Footer: a board you can burn. Where the pointer stays longer, the rows get thicker.
const box = one(".foot-rows"), canvas = box.querySelector("canvas")!, css = getComputedStyle(document.documentElement), colour = css.getPropertyValue("--burn").trim(), hot = css.getPropertyValue("--hot").trim();
const ROWS = innerWidth < 700 ? 20 : 34, COLS = innerWidth < 700 ? 220 : 520;
let word: Tone | undefined, extra = new Float32Array(ROWS * COLS), stop = () => {}, part = 1, spot: { x: number; y: number; vx: number } | undefined, raf = 0;
const lines = (text: string): Tone => { const aspect = canvas.width / canvas.height; return drawnTone(ROWS, COLS, aspect, (g, w, h) => { g.fillStyle = "#000"; g.font = "880 100px Archivo"; const m = g.measureText(text), tall = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent, k = Math.min((w * 0.95) / m.width, (h * 0.82) / tall); g.translate(w / 2, h / 2); g.scale(k, k); g.textAlign = "center"; g.fillText(text, 0, (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2); }); };
const paint = () => { if (word) paintRows(canvas, { rows: ROWS, cols: COLS, data: word.data.map((v, i) => Math.min(1, v + extra[i])) }, { colour, hot, least: 0.07, part }); };
const draw = async (text: string) => { stop(); await document.fonts.load("880 90px Archivo"); word = lines(text); extra.fill(0); hiss(0.5, 0.6); stop = run(1700, (t) => { part = t; paint(); }, () => hiss(0)); };
const linger = () => {
  raf = 0; if (!spot || !word) return; const ratio = canvas.width / canvas.height, slow = 1 / (1 + Math.abs(spot.vx) * 30);
  const r0 = Math.max(0, Math.floor((spot.y - 0.2) * ROWS)), r1 = Math.min(ROWS, Math.ceil((spot.y + 0.2) * ROWS)), c0 = Math.max(0, Math.floor((spot.x - 0.2 / ratio) * COLS)), c1 = Math.min(COLS, Math.ceil((spot.x + 0.2 / ratio) * COLS));
  for (let r = r0; r < r1; r++) for (let x = c0; x < c1; x++) { const d = (((x / COLS - spot.x) * ratio) ** 2 + ((r + 0.5) / ROWS - spot.y) ** 2) * 170; if (d < 4) { const i = r * COLS + x; extra[i] = Math.min(1, extra[i] + 0.085 * slow * Math.exp(-d)); } }
  spot.vx *= 0.8; hiss(0.8, 1 - slow); paint(); raf = requestAnimationFrame(linger);
};
new IntersectionObserver(([e], o) => { if (!e.isIntersecting) return; o.disconnect(); fit(canvas); if (!word) void draw("HeatBrush"); }, { threshold: 0.2 }).observe(box);
box.addEventListener("pointermove", (e) => { const r = box.getBoundingClientRect(), x = (e.clientX - r.left) / r.width; spot = { x, y: (e.clientY - r.top) / r.height, vx: Math.max(Math.abs(x - (spot?.x ?? x)), spot?.vx ?? 0) }; if (!raf) raf = requestAnimationFrame(linger); });
for (const n of ["pointerleave", "pointercancel", "pointerup"]) box.addEventListener(n, () => { spot = undefined; hiss(0); });
one("#board-form").addEventListener("submit", (e) => { e.preventDefault(); if (!word) fit(canvas); void draw(one<HTMLInputElement>("#board-word").value.trim() || "HeatBrush"); });
let width = innerWidth; addEventListener("resize", () => { if (innerWidth === width || !word) return; width = innerWidth; fit(canvas); paint(); });

// Coins: what you found on the way.
const say = one("#yard-say"), hint = one<HTMLButtonElement>("#hint-coin"), left = () => COINS.filter((c) => !owned().has(c.key));
const yard = startYard(one<HTMLCanvasElement>("#yard"), (coin, found) => { say.innerHTML = found ? `<strong>${coin.name}.</strong> ${coin.got}` : `<strong>A blank coin.</strong> ${coin.hint} <a href="${coin.page}">Take me there</a>`; });
one("#shake").addEventListener("click", yard.shake);
const tally = () => { const n = left().length; hint.textContent = n ? (n === COINS.length ? "How do I win coins?" : `Find the other ${n === 1 ? "one" : n}`) : "Burn all eight on one plate"; }; tally(); onCoin(tally);
hint.addEventListener("click", () => { const c = left()[0]; if (!c) { void burnTheSet(); return; } say.innerHTML = `<strong>${owned().size} of ${COINS.length} coins found.</strong> ${c.hint} <a href="${c.page}">Take me there</a>`; });

// The portrait: 7670 mm in 62.7 minutes.
const drawn = document.getElementById("drawn")!;
setInterval(() => { const mm = (performance.now() / 1000) * (7670 / (62.7 * 60)); drawn.textContent = mm < 1000 ? `${Math.round(mm)} mm` : `${(mm / 1000).toFixed(2)} m`; }, 1000);

if (import.meta.env.PROD && "serviceWorker" in navigator) addEventListener("load", () => { void navigator.serviceWorker.register("/sw.js").catch(() => { /* works without it */ }); });
if (import.meta.env.PROD && "caches" in window) addEventListener("load", () => { void caches.keys().then(async (all) => { if (all.some((k) => k.startsWith("heatbrush-copy-"))) await (await import("./offline")).freshen(); }).catch(() => { /* private window */ }); });
