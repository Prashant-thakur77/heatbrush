import { again, calm } from "../app/dom";

/** Darkness in rows: what the brush would draw, thick where it stays longer. */
export interface Tone { rows: number; cols: number; data: Float32Array }

const art = import.meta.glob<string>("../../art/*.svg", { query: "?raw", import: "default" });

function toneOf(source: CanvasImageSource | ((g: CanvasRenderingContext2D, w: number, h: number) => void), rows: number, cols: number, k = 5): Tone {
  const c = document.createElement("canvas"), h = rows * k; c.width = cols; c.height = h;
  const g = c.getContext("2d", { willReadFrequently: true })!;
  g.fillStyle = "#fff"; g.fillRect(0, 0, cols, h);
  if (typeof source === "function") source(g, cols, h); else g.drawImage(source, 0, 0, cols, h);
  const px = g.getImageData(0, 0, cols, h).data, data = new Float32Array(rows * cols);
  for (let r = 0; r < rows; r++) for (let x = 0; x < cols; x++) { let s = 0; for (let q = 0; q < k; q++) s += 255 - px[((r * k + q) * cols + x) * 4]; data[r * cols + x] = s / k / 255; }
  // Soft ends, like a tip landing and lifting.
  const out = new Float32Array(data.length);
  for (let r = 0; r < rows; r++) for (let x = 0; x < cols; x++) { let s = 0, n = 0; for (let q = -2; q <= 2; q++) if (x + q >= 0 && x + q < cols) { s += data[r * cols + x + q]; n++; } out[r * cols + x] = s / n; }
  return { rows, cols, data: out };
}

export async function artTone(name: string, rows: number, cols = 240): Promise<Tone> {
  // A drawing that cannot be loaded leaves an empty space. The page does not need it.
  const svg = await again(art[`../../art/${name}.svg`]).catch(() => ""); if (!svg) return { rows, cols, data: new Float32Array(rows * cols) };
  const i = new Image(); i.src = "data:image/svg+xml," + encodeURIComponent(svg); await i.decode();
  return toneOf(i, rows, cols);
}

/** A tone made by drawing on a canvas, where one unit across equals one unit down. */
export const drawnTone = (rows: number, cols: number, aspect: number, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void): Tone =>
  toneOf((g, w, h) => { const H = 100, W = H * aspect; g.scale(w / W, h / H); draw(g, W, H); }, rows, cols);

export interface Look { colour: string; hot?: string; /** 0-1, how far the brush has got */ part?: number; /** Extra darkness at a row and column, 0-1 each */ extra?: (r: number, x: number) => number; least?: number }

export function paintRows(c: HTMLCanvasElement, t: Tone, look: Look): void {
  const g = c.getContext("2d")!, W = c.width, H = c.height, pitch = H / t.rows, step = W / (t.cols - 1), full = pitch * 0.44, least = look.least ?? 0;
  g.clearRect(0, 0, W, H);
  g.fillStyle = look.colour;
  const at = (look.part ?? 1) * t.rows, last = Math.min(t.rows - 1, Math.floor(at));
  g.beginPath();
  for (let r = 0; r <= last; r++) {
    const end = r < Math.floor(at) ? t.cols : Math.round((at - r) * t.cols), y = (r + 0.5) * pitch, back = r % 2 === 1;
    const a = back ? t.cols - end : 0, b = back ? t.cols : end, up: number[] = [];
    const flush = (x: number) => { if (up.length > 1) { const x0 = x - up.length; g.moveTo(x0 * step, y - up[0]); up.forEach((v, i) => g.lineTo((x0 + i) * step, y - v)); for (let i = up.length - 1; i >= 0; i--) g.lineTo((x0 + i) * step, y + up[i]); } up.length = 0; };
    for (let x = a; x < b; x++) { const d = Math.max(least, Math.min(1.08, t.data[r * t.cols + x] + (look.extra?.(r, x) ?? 0))); if (d > 0.13 || least) up.push(d * full); else flush(x); }
    flush(b);
  }
  g.fill();
  if (look.hot && at < t.rows) { const f = at - last; g.fillStyle = look.hot; g.beginPath(); g.arc((last % 2 ? 1 - f : f) * W, (last + 0.5) * pitch, pitch * 1.05, 0, 7); g.fill(); }
}

export function fit(c: HTMLCanvasElement, most = 2): void {
  const r = c.getBoundingClientRect(), k = Math.min(most, devicePixelRatio || 1);
  c.width = Math.max(2, Math.round(r.width * k)); c.height = Math.max(2, Math.round(r.height * k));
}

/** Runs f from 0 to 1 over some milliseconds. Calling the result stops it. */
export function run(ms: number, f: (t: number) => void, done?: () => void): () => void {
  if (calm()) { f(1); done?.(); return () => {}; }
  let raf = 0; const from = performance.now();
  const go = (now: number) => { const t = Math.min(1, Math.max(0, (now - from) / ms)); f(t); if (t < 1) raf = requestAnimationFrame(go); else done?.(); };
  raf = requestAnimationFrame(go);
  return () => cancelAnimationFrame(raf);
}

/** Lets the pointer burn a drawing further: the longer it stays, the thicker the rows. */
function linger(c: HTMLCanvasElement, t: Tone, colour: string, busy: () => boolean): void {
  const extra = new Float32Array(t.data.length); let x = 0, y = 0, on = false, raf = 0;
  const step = () => {
    raf = 0; if (!on || busy()) return;
    for (let r = Math.max(0, Math.floor((y - 0.12) * t.rows)); r < Math.min(t.rows, (y + 0.12) * t.rows); r++) for (let k = Math.max(0, Math.floor((x - 0.12) * t.cols)); k < Math.min(t.cols, (x + 0.12) * t.cols); k++) { const i = r * t.cols + k; extra[i] = Math.min(1, extra[i] + 0.09 * Math.exp(-((k / t.cols - x) ** 2 + ((r + 0.5) / t.rows - y) ** 2) * 420)); }
    paintRows(c, t, { colour, extra: (r, k) => extra[r * t.cols + k] }); raf = requestAnimationFrame(step);
  };
  const move = (e: PointerEvent) => { const b = c.getBoundingClientRect(); x = (e.clientX - b.left) / b.width; y = (e.clientY - b.top) / b.height; on = true; if (!raf) raf = requestAnimationFrame(step); };
  c.addEventListener("pointerdown", move); c.addEventListener("pointermove", move);
  for (const n of ["pointerleave", "pointercancel"]) c.addEventListener(n, () => { on = false; }); c.addEventListener("pointerup", (e) => { if (e.pointerType === "touch") on = false; });
}

/** Every <canvas data-art="owl"> burns in when it is first seen, and again when pointed at. */
export function startArt(): void {
  const css = getComputedStyle(document.documentElement), colour = css.getPropertyValue("--burn").trim(), hot = css.getPropertyValue("--hot").trim();
  const seen = new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting) { seen.unobserve(e.target); void start(e.target as HTMLCanvasElement); } }, { rootMargin: "0px 0px -12% 0px" });
  const start = async (c: HTMLCanvasElement) => {
    fit(c);
    const t = await artTone(c.dataset.art!, Number(c.dataset.rows ?? 46));
    let stop = () => {}, busy = false;
    const burn = (ms: number) => { if (busy) return; busy = true; stop = run(ms, (part) => paintRows(c, t, { colour, hot, part }), () => { busy = false; }); };
    burn(1500);
    if (c.closest(".open")) linger(c, t, colour, () => busy);
    else (c.closest("a, button") ?? c).addEventListener("pointerenter", (e) => { if ((e as PointerEvent).pointerType === "mouse") burn(900); });
    let w = c.clientWidth;
    addEventListener("resize", () => { if (c.clientWidth === w) return; w = c.clientWidth; stop(); busy = false; fit(c); paintRows(c, t, { colour }); });
  };
  for (const c of document.querySelectorAll<HTMLCanvasElement>("canvas[data-art]")) seen.observe(c);
}
