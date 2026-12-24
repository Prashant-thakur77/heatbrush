import "./site";
import "./page.css";
import { again, calm, save } from "../app/dom";
import { rampColour } from "../core/heat";
import { clack } from "./sound";
import { drawnTone, fit, paintRows, run } from "./rows";
import brownUrl from "../../samples/any-printer/brown-test.3mf?url&no-inline";
import lampUrl from "../../samples/any-printer/lamp-test.3mf?url&no-inline";
import rehearsalUrl from "../../samples/rehearsal/rehearsal.gcode?url&no-inline";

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

// A browser fetches a download link by itself, past the copy kept for use without internet. So the page fetches the file and hands it over.
for (const a of document.querySelectorAll<HTMLAnchorElement>("a[download]")) a.addEventListener("click", async (e) => {
  if (new URL(a.href).origin !== location.origin) return;
  e.preventDefault();
  const r = await fetch(a.href).catch(() => undefined), name = a.download || a.href.split("/").pop()!, was = a.textContent;
  if (r?.ok) save(new Uint8Array(await r.arrayBuffer()), name, r.headers.get("content-type") ?? "text/plain"); else { a.textContent = "Not available without internet"; setTimeout(() => { a.textContent = was; }, 2500); }
});

// How it works: three things to try. Loaded only there.
if (at("offline-save")) void again(() => import("./offline")).then((m) => m.start(), () => {});
if (at("layers")) void again(() => import("./how")).then((m) => m.start(), () => {});

// Guide: which part you are reading, a list that remembers its ticks, and a look at what can go wrong.
const side = [...document.querySelectorAll<HTMLAnchorElement>(".side a")];
if (side.length) {
  const parts = side.map((a) => document.querySelector<HTMLElement>(a.hash)!);
  let here = -1;
  const mark = () => { let n = 0; parts.forEach((p, i) => { if (p.getBoundingClientRect().top < innerHeight * 0.4) n = i; }); side.forEach((a, i) => { if (i === n) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current"); }); if (n !== here) { here = n; const a = side[n], box = a.parentElement!; box.scrollTo({ left: a.offsetLeft - (box.clientWidth - a.offsetWidth) / 2, behavior: calm() ? "auto" : "smooth" }); } };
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

// Guide: a small drawing beside each step.
const shape = (d: string) => (g: CanvasRenderingContext2D) => { g.strokeStyle = g.fillStyle = "#000"; g.lineWidth = 9; g.lineJoin = g.lineCap = "round"; const p = new Path2D(d); g.stroke(p); };
const STEPS: Record<string, (g: CanvasRenderingContext2D) => void> = {
  plate: (g) => { g.fillStyle = "#999"; g.beginPath(); g.roundRect(18, 18, 64, 64, 12); g.fill(); shape("M18 30a12 12 0 0 1 12-12h40a12 12 0 0 1 12 12v40a12 12 0 0 1-12 12h-40a12 12 0 0 1-12-12z")(g); },
  slice: (g) => { for (let i = 0; i < 4; i++) { g.fillStyle = i % 2 ? "#888" : "#000"; g.beginPath(); g.roundRect(16 + i * 5, 74 - i * 17, 68 - i * 10, 12, 6); g.fill(); } },
  save: shape("M28 14h28l18 18v54h-46zM51 38v28M39 55l12 12l12-12"),
  face: (g) => { g.fillStyle = "#000"; g.beginPath(); g.ellipse(50, 38, 17, 21, 0, 0, 7); g.fill(); g.fillStyle = "#777"; g.beginPath(); g.ellipse(50, 92, 36, 27, 0, 0, 7); g.fill(); },
  photo: (g) => { shape("M14 34h18l8-12h20l8 12h18v46H14z")(g); g.beginPath(); g.arc(50, 56, 12, 0, 7); g.stroke(); },
  send: shape("M14 50L86 18L62 84L48 58zM48 58L86 18"),
  add: shape("M50 20v60M20 50h60"),
  print: (g) => { g.fillStyle = "#000"; g.beginPath(); g.roundRect(32, 12, 36, 34, 6); g.fill(); g.fillStyle = "#777"; g.fillRect(40, 48, 20, 10); g.fillStyle = "#000"; g.beginPath(); g.moveTo(41, 60); g.lineTo(59, 60); g.lineTo(52, 74); g.lineTo(48, 74); g.fill(); g.fillRect(12, 80, 40, 8); },
};
const small = new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting) { small.unobserve(e.target); const c = e.target as HTMLCanvasElement; fit(c); const t = drawnTone(24, 120, 1, STEPS[c.dataset.draw!]); run(900, (part) => paintRows(c, t, { colour: BURN, hot: css.getPropertyValue("--hot").trim(), part })); } }, { rootMargin: "0px 0px -15% 0px" });
for (const c of document.querySelectorAll("[data-draw]")) small.observe(c);

// Questions: opening one makes the picture beside it burn again.
for (const d of document.querySelectorAll<HTMLDetailsElement>(".ask details")) d.querySelector("summary")!.addEventListener("click", () => { if (!d.open) d.closest(".ask")!.querySelector("canvas")!.dispatchEvent(new PointerEvent("pointerenter", { pointerType: "mouse" })); });

// Proof: hand the owl each broken file, and one good one.
const tries = at("tries");
if (tries) {
  const nums = at("nums")!, sayTry = at("try-say")!, mark = at("try-mark")!; tries.hidden = false; let walk = 0;
  const all = [...document.querySelectorAll(".refused li")].map((li) => [li.querySelector("strong")!.textContent!, li.querySelector("span")!.textContent!]);
  const show = (n: number) => {
    const b = nums.children[n] as HTMLElement, good = n === all.length, name = document.createElement("strong"); press(nums.children, b); b.classList.add("done");
    name.textContent = good ? "An untouched file" : all[n][0]; sayTry.replaceChildren(name, good ? "All 15 checks pass. The owl let 8 of 8 good files through." : all[n][1]);
    mark.textContent = good ? "Yes." : "No."; mark.classList.toggle("yes", good); mark.classList.remove("on"); void mark.offsetWidth; mark.classList.add("on");
  };
  for (let n = 0; n <= all.length; n++) { const b = document.createElement("button"); b.type = "button"; b.textContent = n < all.length ? String(n + 1) : "OK"; b.setAttribute("aria-pressed", "false"); b.setAttribute("aria-label", n < all.length ? `File ${n + 1}: ${all[n][0]}` : "OK: a good file"); if (n === all.length) b.classList.add("good"); b.addEventListener("click", () => { clearInterval(walk); show(n); clack(0.6, 0.6); }); nums.append(b); }
  // The first few go by on their own, to show what the numbers do.
  new IntersectionObserver(([e], o) => { if (!e.isIntersecting) return; o.disconnect(); show(0); if (calm()) return; let n = 0; walk = window.setInterval(() => { if (++n > 3) clearInterval(walk); else show(n); }, 1500); }, { threshold: 0.4 }).observe(nums);
}

// Own a U1: the frame moves to the part you point at.
const parts = [...document.querySelectorAll<HTMLButtonElement>("#parts button")];
if (parts.length) {
  const show = (b: HTMLButtonElement) => { const [x, y, w, h] = b.dataset.box!.split(" "), f = at("frame")!; press(parts, b); for (const [k, v] of [["--x", x], ["--y", y], ["--bw", w], ["--bh", h]]) f.style.setProperty(k, `${v}%`); };
  for (const b of parts) for (const e of ["click", "pointerenter", "focus"]) b.addEventListener(e, () => show(b));
  show(parts[0]);
  const files = import.meta.glob<string>("../../samples/ready/*.gcode", { query: "?url", import: "default", eager: true });
  for (const a of document.querySelectorAll<HTMLAnchorElement>("[data-ready]")) a.href = files[`../../samples/ready/${a.dataset.ready}.gcode`];
}

// The lamp test, for any printer: the plate turns and the hearts take turns.
const turn = at<HTMLButtonElement>("turn");
if (turn) {
  let quarters = 0;
  turn.addEventListener("click", () => { turn.style.setProperty("--turn", `${++quarters * 90}deg`); turn.classList.toggle("turned", quarters % 2 === 1); });
  at<HTMLAnchorElement>("rehearsal-file")!.href = rehearsalUrl;
  at<HTMLAnchorElement>("brown-file")!.href = brownUrl;
  at<HTMLAnchorElement>("lamp-file")!.href = lampUrl;
}

// Not found: 404 in rows, and bare wood you can burn.
const lost = at<HTMLCanvasElement>("lost");
if (lost) void document.fonts.load("880 90px Archivo").then(() => {
  fit(lost);
  const ROWS = innerWidth < 700 ? 30 : 40, COLS = 360, aspect = lost.width / lost.height, big = Math.min(104, aspect * 58);
  const tone = drawnTone(ROWS, COLS, aspect, (g, w, h) => { g.fillStyle = "#000"; g.font = `880 ${big}px Archivo`; g.textAlign = "center"; g.fillText("404", w / 2, h / 2 + big * 0.36); }), extra = new Float32Array(ROWS * COLS);
  const draw = (part = 1) => paintRows(lost, { ...tone, data: tone.data.map((v, i) => v + extra[i]) }, { colour: BURN, hot: css.getPropertyValue("--hot").trim(), least: 0.06, part });
  run(1600, draw);
  let spot: { x: number; y: number } | undefined;
  const burn = () => { if (!spot) return; for (let r = 0; r < ROWS; r++) for (let x = 0; x < COLS; x++) { const d = (((x / COLS - spot.x) * aspect) ** 2 + (r / ROWS - spot.y) ** 2) * 260; if (d < 5) extra[r * COLS + x] = Math.min(1, extra[r * COLS + x] + 0.09 * Math.exp(-d)); } draw(); requestAnimationFrame(burn); };
  lost.addEventListener("pointermove", (e) => { const r = lost.getBoundingClientRect(), was = spot; spot = { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height }; if (!was) burn(); });
  for (const n of ["pointerleave", "pointercancel"]) lost.addEventListener(n, () => { spot = undefined; });
  if (calm()) draw();
});
