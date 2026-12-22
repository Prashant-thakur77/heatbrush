import "./site.css";
import { calm } from "../app/dom";
import { drawnTone, fit, paintRows, run, startArt, type Tone } from "./rows";

const $$ = <T extends Element = HTMLElement>(s: string) => [...document.querySelectorAll<T>(s)];
const one = <T extends Element = HTMLElement>(s: string) => document.querySelector<T>(s)!;

// The mark draws itself once per visit, not on every page.
try { if (!sessionStorage.getItem("heatbrush-hello")) { sessionStorage.setItem("heatbrush-hello", "1"); const h = document.documentElement; h.classList.add("hello"); setTimeout(() => h.classList.remove("hello"), 1600); } } catch { /* storage is off: the still mark is fine */ }

// Header: leaves on the way down, comes back on the way up, turns light over dark parts.
const top = one(".top"), dark = $$(".on-deep");
let was = scrollY;
const header = () => {
  const y = scrollY;
  if (Math.abs(y - was) > 6 || y < 80) { top.classList.toggle("away", y > was && y > 160 && !top.contains(document.activeElement)); was = y; }
  top.classList.toggle("solid", y > 40);
  top.classList.toggle("dark", dark.some((d) => { const r = d.getBoundingClientRect(); return r.top < 34 && r.bottom > 34; }));
};
addEventListener("scroll", header, { passive: true }); addEventListener("load", header); header();
top.addEventListener("focusin", () => top.classList.remove("away"));

const menu = one<HTMLDialogElement>(".menu");
one(".menu-open").addEventListener("click", () => menu.showModal());
one(".menu-shut").addEventListener("click", () => menu.close());
menu.addEventListener("click", (e) => { if ((e.target as Element).closest("a")) menu.close(); });

// Big headlines are drawn in rows the first time they are seen.
if (!calm()) {
  const seen = new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting) { seen.unobserve(e.target); e.target.classList.remove("wait"); e.target.classList.add("draw"); } }, { rootMargin: "0px 0px -2% 0px" });
  for (const h of $$("main h2, .foot-line")) if (h.getBoundingClientRect().top > innerHeight) { h.classList.add("wait"); seen.observe(h); }
}
startArt();

// Footer: 300° in rows, then the H. Press the rows and they burn darker.
const box = one(".foot-rows"), canvas = box.querySelector("canvas")!, css = getComputedStyle(document.documentElement);
const ROWS = innerWidth < 700 ? 24 : 34, COLS = innerWidth < 700 ? 180 : 420;
let number: Tone, logo: Tone, mix = 0, shown = false, stop = () => {}, press: { x: number; y: number; k: number } | undefined, timer = 0, part = 1;
const paint = () => {
  if (!number) return;
  const data = number.data.map((v, i) => v + (logo.data[i] - v) * smooth(mix * 1.6 - 0.6 * ((i % COLS) / COLS)));
  const p = press, ratio = canvas.width / canvas.height;
  paintRows(canvas, { rows: ROWS, cols: COLS, data }, { colour: css.getPropertyValue("--burn").trim(), hot: css.getPropertyValue("--hot").trim(), least: 0.07, part, extra: p && ((r, x) => p.k * Math.exp(-(((x / COLS - p.x) * ratio) ** 2 + (r / ROWS - p.y) ** 2) * 60)) });
};
const smooth = (t: number) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };
const morph = (to: number) => { stop(); const from = mix; stop = run(1300, (t) => { mix = from + (to - from) * t; paint(); }); };
const again = () => { clearInterval(timer); if (!calm()) timer = window.setInterval(() => morph(mix > 0.5 ? 0 : 1), 8000); };
new IntersectionObserver(async ([e]) => {
  if (!e.isIntersecting) { clearInterval(timer); return; }
  again();
  if (shown) return;
  shown = true;
  await document.fonts.load("880 90px Archivo");
  fit(canvas);
  const aspect = canvas.width / canvas.height;
  number = drawnTone(ROWS, COLS, aspect, (g, w, h) => { g.fillStyle = "#000"; g.font = "880 104px Archivo"; g.textAlign = "center"; g.fillText("300°", w / 2, h * 0.875); });
  logo = drawnTone(ROWS, COLS, aspect, (g, w) => { g.fillStyle = "#000"; const x = w / 2 - 46; g.fillRect(x, 10, 26, 80); g.fillRect(x + 54, 10, 26, 80); g.fillRect(x, 42, 106, 16); });
  run(1900, (t) => { part = t; paint(); });
}, { threshold: 0.25 }).observe(box);
box.addEventListener("pointermove", (e) => { const r = box.getBoundingClientRect(); press = { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height, k: 0.75 }; requestAnimationFrame(paint); });
box.addEventListener("pointerleave", () => { const p = press; if (p) run(500, (t) => { p.k = 0.75 * (1 - t); paint(); if (t === 1) press = undefined; }); });
one("#press").addEventListener("click", () => { stop(); mix = mix > 0.5 ? 0 : 1; run(1900, (t) => { part = t; paint(); }); again(); });
let width = innerWidth;
addEventListener("resize", () => { if (innerWidth === width || !shown) return; width = innerWidth; fit(canvas); paint(); });

// The portrait: 7670 mm in 62.7 minutes.
const drawn = one("#drawn");
setInterval(() => { const mm = (performance.now() / 1000) * (7670 / (62.7 * 60)); drawn.textContent = mm < 1000 ? `${Math.round(mm)} mm` : `${(mm / 1000).toFixed(2)} m`; }, 1000);
