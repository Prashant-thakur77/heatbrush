import "./site";
import "./page.css";
import { calm } from "../app/dom";
import { rampColour } from "../core/heat";
import { drawnTone, fit, paintRows, run } from "./rows";

const at = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T | null;
const css = getComputedStyle(document.documentElement), BURN = css.getPropertyValue("--burn").trim();
const press = (all: Iterable<Element>, on: Element) => { for (const b of all) b.setAttribute("aria-pressed", String(b === on)); };

// The header sits on wood on some pages.
const wood = [...document.querySelectorAll<HTMLElement>(".on-wood")], top = document.querySelector(".top")!;
const tint = () => top.classList.toggle("wooden", wood.some((w) => { const r = w.getBoundingClientRect(); return r.top < 34 && r.bottom > 34; }));
addEventListener("scroll", tint, { passive: true }); addEventListener("load", tint); tint();

for (const i of document.querySelectorAll<HTMLElement>("[data-shade]")) i.style.background = `rgb(${rampColour(Number(i.dataset.shade)).map(Math.round).join()})`;

for (const b of document.querySelectorAll<HTMLButtonElement>(".copy")) b.addEventListener("click", async () => {
  const code = b.previousElementSibling as HTMLElement;
  try { await navigator.clipboard.writeText(code.textContent!); b.textContent = "Copied"; } catch { getSelection()?.selectAllChildren(code); b.textContent = "Selected"; }
  setTimeout(() => { b.textContent = "Copy"; }, 1600);
});

// How it works: three things to try. Loaded only there.
if (at("layers")) void import("./how").then((m) => m.start());

// Guide: which part you are reading, a list that remembers its ticks, and a look at what can go wrong.
const side = [...document.querySelectorAll<HTMLAnchorElement>(".side a")];
if (side.length) {
  const parts = side.map((a) => document.querySelector<HTMLElement>(a.hash)!);
  const mark = () => { let n = 0; parts.forEach((p, i) => { if (p.getBoundingClientRect().top < innerHeight * 0.4) n = i; }); side.forEach((a, i) => { if (i === n) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current"); }); };
  addEventListener("scroll", mark, { passive: true }); mark();
}
const ticks = [...document.querySelectorAll<HTMLInputElement>(".todo input")];
if (ticks.length) {
  let kept = ""; try { kept = localStorage.getItem("heatbrush-ready") ?? ""; } catch { /* private window */ }
  const say = () => { const left = ticks.filter((t) => !t.checked).length; at("todo-say")!.textContent = left === 0 ? "Ready. Go and print the test plate." : left === ticks.length ? "" : `${left} to go.`; };
  ticks.forEach((t, i) => { t.checked = kept[i] === "1"; t.addEventListener("change", () => { say(); try { localStorage.setItem("heatbrush-ready", ticks.map((x) => Number(x.checked)).join("")); } catch { /* private window */ } }); });
  say();
}
const FIXES: [string, string, (r: number, x: number, bar: number) => number][] = [
  ["No mark at all", "Head 4 is too high. Lower the brush height, or calibrate the heads again.", () => 0],
  ["A groove", "Head 4 is too low. Raise the brush height.", (_, __, b) => b * 1.3],
  ["Smears or shine", "The nozzle was not clean, or the filament has little wood in it.", (r, x, b) => b * 0.35 + Math.max(0, Math.sin(x * 40 + r * 1.7)) * 0.4 * Math.max(0, 1 - Math.abs(x - 0.55) * 2.4)],
  ["Too dark", "Raise the slowest speed, or lower the brush heat.", (_, x, b) => b * (1.15 - x * 0.15)],
  ["Too light", "Set the slowest speed to 1 mm/s.", (_, x, b) => b * (0.34 - x * 0.2)],
  ["A mark on one side only", "The plate is not flat. Level the bed and iron the top face.", (_, x, b) => b * Math.max(0, 1 - x * 1.9)],
];
const fixView = at<HTMLCanvasElement>("fix-view");
if (fixView) {
  const box = at("fixes")!, ROWS = 14, COLS = 220; let stop = () => {}, tone = FIXES[0][2];
  const draw = (t: number) => paintRows(fixView, { rows: ROWS, cols: COLS, data: Float32Array.from({ length: ROWS * COLS }, (_, i) => { const r = Math.floor(i / COLS), x = (i % COLS) / COLS, bar = r > 2 && r < 11 && x > 0.12 && x < 0.88 ? 1 - Math.floor((x - 0.12) / 0.152) * 0.18 : 0; return tone(r, x, bar); }) }, { colour: BURN, hot: css.getPropertyValue("--hot").trim(), part: t });
  for (const [name, say, how] of FIXES) {
    const b = document.createElement("button"); b.type = "button"; b.textContent = name; b.setAttribute("aria-pressed", "false");
    b.addEventListener("click", () => { press(box.children, b); at("fix-say")!.textContent = say; tone = how; stop(); fit(fixView); stop = run(800, draw); });
    box.append(b);
  }
  new IntersectionObserver(([e], o) => { if (e.isIntersecting) { o.disconnect(); (box.children[1] as HTMLElement).click(); } }, { threshold: 0.5 }).observe(fixView);
}

// Own a U1: the frame moves to the part you point at.
const parts = [...document.querySelectorAll<HTMLButtonElement>("#parts button")];
if (parts.length) {
  const show = (b: HTMLButtonElement) => { const [x, y, w, h] = b.dataset.box!.split(" "), f = at("frame")!; press(parts, b); for (const [k, v] of [["--x", x], ["--y", y], ["--bw", w], ["--bh", h]]) f.style.setProperty(k, `${v}%`); };
  for (const b of parts) for (const e of ["click", "pointerenter", "focus"]) b.addEventListener(e, () => show(b));
  show(parts[0]);
  void import("../../samples/ready/test-plate.gcode?url").then((m) => { at<HTMLAnchorElement>("ready")!.href = m.default; });
}

// Not found: 404 in rows, and bare wood you can burn.
const lost = at<HTMLCanvasElement>("lost");
if (lost) void document.fonts.load("880 90px Archivo").then(() => {
  fit(lost);
  const ROWS = innerWidth < 700 ? 30 : 40, COLS = 360, aspect = lost.width / lost.height, big = innerWidth < 700 ? 62 : 104;
  const tone = drawnTone(ROWS, COLS, aspect, (g, w, h) => { g.fillStyle = "#000"; g.font = `880 ${big}px Archivo`; g.textAlign = "center"; g.fillText("404", w / 2, h / 2 + big * 0.36); }), extra = new Float32Array(ROWS * COLS);
  const draw = (part = 1) => paintRows(lost, { ...tone, data: tone.data.map((v, i) => v + extra[i]) }, { colour: BURN, hot: css.getPropertyValue("--hot").trim(), least: 0.06, part });
  run(1600, draw);
  let spot: { x: number; y: number } | undefined;
  const burn = () => { if (!spot) return; for (let r = 0; r < ROWS; r++) for (let x = 0; x < COLS; x++) { const d = (((x / COLS - spot.x) * aspect) ** 2 + (r / ROWS - spot.y) ** 2) * 260; if (d < 5) extra[r * COLS + x] = Math.min(1, extra[r * COLS + x] + 0.09 * Math.exp(-d)); } draw(); requestAnimationFrame(burn); };
  lost.addEventListener("pointermove", (e) => { const r = lost.getBoundingClientRect(), was = spot; spot = { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height }; if (!was) burn(); });
  for (const n of ["pointerleave", "pointercancel"]) lost.addEventListener(n, () => { spot = undefined; });
  if (calm()) draw();
});
