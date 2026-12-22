import { $, calm } from "../app/dom";
import { FILAMENTS, fromFront, paintGloss } from "../core/gloss";
import type { Grid } from "../core/grid";

const COVERS = import.meta.glob<string>("./data/two-*.webp", { query: "?url", import: "default", eager: true });
const PAIRS = [
  { names: ["Heart", "Star"], paint: "Red", go: "picture=heart&second=star" },
  { names: ["Snowflake", "Leaf"], paint: "Green", go: "picture=snowflake&second=leaf" },
  { names: ["Yes", "No"], paint: "Black", go: "name=YES&second=NO" },
];
type Cover = Float32Array;

/** Two pictures in one plate. The visitor carries the lamp around it, and one picture hands over to the other. */
export function startTurn(): void {
  const c = $<HTMLCanvasElement>("two-view"), stage = $("two-stage"), lamp = $("lamp"), g = c.getContext("2d")!, N = innerWidth < 900 ? 400 : 560;
  c.width = c.height = N;
  const mask: Grid = { w: N, h: N, x0: 0, y0: 0, cell: 70 / N, data: new Float32Array(N * N) }, image = new ImageData(N, N), kept = new Map<string, Cover>();
  let pair = PAIRS[0], covers: [Cover, Cover] | undefined, raf = 0, last = 0, touched = -1e9, at = -Math.PI / 2, want = at, said = "";
  const load = async (name: string): Promise<Cover> => {
    const known = kept.get(name); if (known) return known;
    const i = new Image(); i.src = COVERS[`./data/two-${name.toLowerCase()}.webp`]; await i.decode();
    const b = document.createElement("canvas"); b.width = b.height = N; const q = b.getContext("2d", { willReadFrequently: true })!; q.drawImage(i, 0, 0, N, N);
    const d = q.getImageData(0, 0, N, N).data, out = new Float32Array(N * N);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const o = (y * N + x) * 4, n = (N - 1 - y) * N + x; out[n] = d[o] / 255; mask.data[n] = d[o + 3] > 127 ? 1 : 0; }
    kept.set(name, out); return out;
  };
  // Screen angles: 0 is right of the plate, a quarter turn is in front of it.
  const show = () => {
    const x = Math.cos(at), y = Math.sin(at), light = { x: 0.5 + 0.45 * x, y: 0.5 - 0.45 * y };
    stage.style.setProperty("--x", x.toFixed(4)); stage.style.setProperty("--y", y.toFixed(4)); lamp.style.setProperty("--at", `${at.toFixed(4)}rad`);
    const front = fromFront(light) > 0.5, text = `${front ? "In line with the plate" : "Beside the plate"}: you see ${pair.names[front ? 0 : 1].toLowerCase()}`;
    lamp.setAttribute("aria-valuenow", String(Math.round((((at * 180) / Math.PI) % 360 + 360) % 360))); if (text !== said) lamp.setAttribute("aria-valuetext", said = text);
    if (covers) { paintGloss(image.data, mask, covers[0], FILAMENTS[pair.paint], light, 0, N - 1, covers[1]); g.putImageData(image, 0, 0); }
  };
  const frame = (now: number) => {
    const dt = Math.min(60, now - last); last = now;
    if (now - touched > 4000) want += dt / 1900;
    at += (want - at) * (1 - Math.exp(-dt / 130));
    show(); raf = requestAnimationFrame(frame);
  };
  const to = (angle: number) => { touched = performance.now(); want = at + Math.atan2(Math.sin(angle - at), Math.cos(angle - at)); if (calm() || !raf) { at = want; show(); } };
  const point = (e: PointerEvent) => { const r = stage.getBoundingClientRect(); to(Math.atan2(e.clientY - r.top - r.height / 2, e.clientX - r.left - r.width / 2)); };
  stage.addEventListener("pointerdown", (e) => { point(e); if (e.target === lamp || lamp.contains(e.target as Node) || e.pointerType === "mouse") { e.preventDefault(); lamp.focus({ preventScroll: true }); stage.setPointerCapture(e.pointerId); } });
  stage.addEventListener("pointermove", (e) => { if (stage.hasPointerCapture(e.pointerId)) point(e); });
  lamp.addEventListener("keydown", (e) => { const d = { ArrowRight: 15, ArrowUp: 15, ArrowLeft: -15, ArrowDown: -15, PageUp: 90, PageDown: -90 }[e.key]; if (!d) return; e.preventDefault(); to(want + (d * Math.PI) / 180); });

  const pick = async (p: (typeof PAIRS)[number]) => {
    pair = p; for (const [i, b] of [...$("two-pairs").children].entries()) b.setAttribute("aria-pressed", String(PAIRS[i] === p));
    $<HTMLAnchorElement>("two-go").href = `./burn?finish=shine&colour=${p.paint.toLowerCase()}&${p.go}`; c.setAttribute("aria-label", `Preview: one plate with two pictures, ${p.names.join(" and ").toLowerCase()}. The lamp decides which one you see.`);
    stage.style.setProperty("--edge", `rgb(${FILAMENTS[p.paint].map((v) => Math.round(v * 0.42)).join()})`);
    const next = await Promise.all([load(p.names[0]), load(p.names[1])]); if (pair !== p) return; covers = next as [Cover, Cover]; if (!raf) show();
  };
  for (const p of PAIRS) { const b = document.createElement("button"); b.type = "button"; b.innerHTML = `${p.names[0]} <span>or</span> ${p.names[1]}`; b.addEventListener("click", () => void pick(p)); $("two-pairs").append(b); }
  const near = new IntersectionObserver(([e]) => { if (e.isIntersecting) { near.disconnect(); void pick(pair); } }, { rootMargin: "120% 0px" }); near.observe(stage);
  new IntersectionObserver(([e]) => { cancelAnimationFrame(raf); raf = 0; if (e.isIntersecting && !calm()) { last = performance.now(); raf = requestAnimationFrame(frame); } }).observe(stage);
}
