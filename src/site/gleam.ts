import { $, calm } from "../app/dom";
import { FILAMENTS, paintGloss } from "../core/gloss";
import type { Grid } from "../core/grid";

const COVERS = import.meta.glob<string>("./data/shine-*.webp", { query: "?url", import: "default", eager: true });
const THUMBS = import.meta.glob<string>("../../samples/shapes/*.png", { query: "?url", import: "default", eager: true });
const SHAPES = ["Snowflake", "Star", "Heart", "Moon", "Paw", "Leaf"];

/** A polished plate that leans towards the pointer, so the shine runs over the shape. */
export function startGleam(): void {
  const c = $<HTMLCanvasElement>("gleam"), stage = c.parentElement!, g = c.getContext("2d")!, N = innerWidth < 900 ? 400 : 560;
  c.width = c.height = N;
  const mask: Grid = { w: N, h: N, x0: 0, y0: 0, cell: 70 / N, data: new Float32Array(N * N) }, image = new ImageData(N, N), covers = new Map<string, Float32Array>();
  let shape = SHAPES[0], base = FILAMENTS.Blue, cover: Float32Array | undefined, from: Float32Array | undefined, blend = 1, raf = 0, last = 0;
  let want = { x: 0.4, y: 0.6 }, touched = -1e9; const light = { x: 0.1, y: 0.7 };
  const load = async (name: string) => {
    const known = covers.get(name); if (known) return known;
    const i = new Image(); i.src = COVERS[`./data/shine-${name.toLowerCase()}.webp`]; await i.decode();
    const b = document.createElement("canvas"); b.width = b.height = N; const q = b.getContext("2d", { willReadFrequently: true })!; q.drawImage(i, 0, 0, N, N);
    const d = q.getImageData(0, 0, N, N).data, out = new Float32Array(N * N);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const o = (y * N + x) * 4, n = (N - 1 - y) * N + x; out[n] = d[o] / 255; mask.data[n] = d[o + 3] > 127 ? 1 : 0; }
    covers.set(name, out); return out;
  };
  const show = () => {
    if (!cover) return;
    let now = cover;
    // The new shape is brushed in from the back row to the front.
    if (from && blend < 1) { const edge = Math.round((1 - blend) * N); now = from.slice(); now.set(cover.subarray(edge * N), edge * N); }
    paintGloss(image.data, mask, now, base, light); g.putImageData(image, 0, 0);
    c.style.transform = `rotateX(${(28 - (light.y - 0.5) * 26).toFixed(2)}deg) rotateY(${((light.x - 0.5) * 34).toFixed(2)}deg) rotateZ(-4deg)`;
  };
  const frame = (now: number) => {
    const dt = Math.min(60, now - last); last = now;
    if (now - touched > 1800) want = { x: 0.5 + 0.42 * Math.sin(now / 1500), y: 0.56 + 0.16 * Math.cos(now / 2100) };
    const k = 1 - Math.exp(-dt / 140); light.x += (want.x - light.x) * k; light.y += (want.y - light.y) * k; blend = Math.min(1, blend + dt / 900);
    show(); raf = requestAnimationFrame(frame);
  };
  const pick = async (name: string) => { shape = name; $<HTMLAnchorElement>("gleam-go").href = `./burn?finish=shine&picture=${name.toLowerCase()}`; c.setAttribute("aria-label", `Preview: a plastic plate with a shiny ${name.toLowerCase()} that catches the light`); const next = await load(name); if (shape !== name) return; from = cover; cover = next; blend = from && !calm() ? 0 : 1; if (!raf) show(); };
  const tint = () => c.style.setProperty("--edge", `rgb(${base.map((v) => Math.round(v * 0.42)).join()})`); tint();
  const press = (box: HTMLElement, b: HTMLElement) => { for (const o of box.children) o.setAttribute("aria-pressed", String(o === b)); };
  for (const name of SHAPES) { const b = document.createElement("button"); b.type = "button"; b.title = name; b.setAttribute("aria-label", name); b.innerHTML = `<img src="${THUMBS[`../../samples/shapes/${name.toLowerCase()}.png`]}" alt="" width="34" height="34" loading="lazy">`; b.addEventListener("click", () => { press($("gleam-shapes"), b); void pick(name); }); $("gleam-shapes").append(b); if (name === shape) press($("gleam-shapes"), b); }
  for (const [name, rgb] of Object.entries(FILAMENTS)) { const b = document.createElement("button"); b.type = "button"; b.title = name; b.setAttribute("aria-label", name); b.style.setProperty("--c", `rgb(${rgb.join()})`); b.addEventListener("click", () => { press($("gleam-paints"), b); base = rgb; tint(); if (!raf) show(); }); $("gleam-paints").append(b); if (rgb === base) press($("gleam-paints"), b); }
  stage.addEventListener("pointermove", (e) => { const r = stage.getBoundingClientRect(); touched = performance.now(); want = { x: (e.clientX - r.left) / r.width, y: 1 - (e.clientY - r.top) / r.height }; if (calm()) { Object.assign(light, want); show(); } });
  // The pictures wait until the chapter is near, and nothing moves while it is off screen.
  const near = new IntersectionObserver(([e]) => { if (e.isIntersecting) { near.disconnect(); light.x = 0.36; light.y = 0.62; void pick(shape); } }, { rootMargin: "120% 0px" }); near.observe(c);
  new IntersectionObserver(([e]) => { cancelAnimationFrame(raf); raf = 0; if (e.isIntersecting && !calm()) { last = performance.now(); raf = requestAnimationFrame(frame); } }).observe(c);
}
