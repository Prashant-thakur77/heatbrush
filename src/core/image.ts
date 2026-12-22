import { makeGrid, type Grid } from "./grid";
import { toLinear } from "./colour";

export interface Picture { width: number; height: number; /** RGBA, 8 bits each */ data: Uint8Array | Uint8ClampedArray }

export interface PictureSettings {
  /** Width of the burned picture, mm */
  size: number;
  /** Centre of the picture on the bed, mm */
  cx: number;
  cy: number;
  /** -100 to 100 */
  brightness: number;
  contrast: number;
  mode: "photo" | "line";
  /** Even out light and dark areas (photos) */
  localContrast: boolean;
  /** Boost edges to make up for the wide nozzle */
  sharpen: boolean;
  invert: boolean;
  /** Leave the corners bare, so the picture sits in an oval */
  oval: boolean;
  /** Fade to bare wood at the border, mm */
  fade: number;
}

export const defaultPicture: PictureSettings = {
  size: 60, cx: 0, cy: 0, brightness: 0, contrast: 0, mode: "photo", localContrast: true, sharpen: true, invert: false, oval: false, fade: 0,
};

const CELL = 0.2;

/** Turns a picture into wanted shades: 0 = bare wood, 1 = the darkest burn. */
export function toneMap(pic: Picture, s: PictureSettings): Grid {
  if (pic.width < 2 || pic.height < 2) throw new Error("This picture is empty.");
  const height = (s.size * pic.height) / pic.width;
  const g = makeGrid(s.cx - s.size / 2, s.cy - height / 2, s.cx + s.size / 2, s.cy + height / 2, CELL);
  const dark = boxSample(pic, g.w, g.h);
  if (s.mode === "photo" && s.localContrast) equalise(dark, g.w, g.h);
  const gain = s.contrast >= 0 ? 1 + s.contrast / 50 : 1 + s.contrast / 125;
  for (let i = 0; i < dark.length; i++) {
    let v = s.invert ? 1 - dark[i] : dark[i];
    v = (v - 0.5) * gain + 0.5 - s.brightness / 200;
    dark[i] = v;
  }
  if (s.mode === "photo" && s.sharpen) unsharp(dark, g.w, g.h, 0.65 / CELL, 0.6);
  if (s.mode === "line") for (let i = 0; i < dark.length; i++) dark[i] = dark[i] > 0.5 ? 1 : 0;
  for (let j = 0; j < g.h; j++) for (let i = 0; i < g.w; i++) {
    let v = Math.min(1, Math.max(0, dark[j * g.w + i]));
    if (s.oval) v *= Math.min(1, Math.max(0, ((1 - Math.hypot((2 * i) / (g.w - 1) - 1, (2 * j) / (g.h - 1) - 1)) * Math.min(g.w, g.h) * CELL) / 2));
    if (s.fade > 0) v *= Math.min(1, (Math.min(i, j, g.w - 1 - i, g.h - 1 - j) * CELL) / s.fade);
    g.data[j * g.w + i] = v;
  }
  return g;
}

/** Averages the picture into w x h cells of darkness (0 white, 1 black). Row 0 is the bottom of the picture. */
function boxSample(pic: Picture, w: number, h: number): Float32Array {
  const out = new Float32Array(w * h);
  const lin = new Float32Array(256).map((_, i) => toLinear(i));
  for (let j = 0; j < h; j++) {
    const y0 = ((h - 1 - j) / h) * pic.height, y1 = ((h - j) / h) * pic.height;
    for (let i = 0; i < w; i++) {
      const x0 = (i / w) * pic.width, x1 = ((i + 1) / w) * pic.width;
      let sum = 0, area = 0;
      for (let y = Math.floor(y0); y < Math.min(pic.height, Math.max(Math.floor(y0) + 1, Math.ceil(y1))); y++) {
        const wy = Math.max(1e-6, Math.min(y + 1, y1) - Math.max(y, y0));
        for (let x = Math.floor(x0); x < Math.min(pic.width, Math.max(Math.floor(x0) + 1, Math.ceil(x1))); x++) {
          const a = wy * Math.max(1e-6, Math.min(x + 1, x1) - Math.max(x, x0));
          const p = (y * pic.width + x) * 4;
          const alpha = pic.data[p + 3] / 255;
          sum += a * (1 - alpha + alpha * (0.2126 * lin[pic.data[p]] + 0.7152 * lin[pic.data[p + 1]] + 0.0722 * lin[pic.data[p + 2]]));
          area += a;
        }
      }
      const Y = sum / area;
      const L = Y > 216 / 24389 ? 116 * Math.cbrt(Y) - 16 : (24389 / 27) * Y;
      out[j * w + i] = 1 - L / 100;
    }
  }
  return out;
}

/** Local histogram equalisation with a clip limit, on an 8 x 8 grid of tiles. */
function equalise(v: Float32Array, w: number, h: number, tiles = 8, clip = 2.0, mix = 0.6): void {
  const BINS = 128;
  const maps: Float32Array[] = [];
  for (let ty = 0; ty < tiles; ty++) for (let tx = 0; tx < tiles; tx++) {
    const hist = new Float32Array(BINS);
    let n = 0;
    for (let y = Math.floor((ty * h) / tiles); y < Math.floor(((ty + 1) * h) / tiles); y++)
      for (let x = Math.floor((tx * w) / tiles); x < Math.floor(((tx + 1) * w) / tiles); x++) { hist[Math.min(BINS - 1, Math.floor(v[y * w + x] * BINS))]++; n++; }
    const limit = Math.max(1, (clip * n) / BINS);
    let extra = 0;
    for (let b = 0; b < BINS; b++) if (hist[b] > limit) { extra += hist[b] - limit; hist[b] = limit; }
    const map = new Float32Array(BINS);
    let run = 0;
    for (let b = 0; b < BINS; b++) { run += hist[b] + extra / BINS; map[b] = n ? run / n : b / BINS; }
    maps.push(map);
  }
  const src = v.slice();
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const fx = Math.min(tiles - 1, Math.max(0, ((x + 0.5) * tiles) / w - 0.5)), fy = Math.min(tiles - 1, Math.max(0, ((y + 0.5) * tiles) / h - 0.5));
    const x0 = Math.floor(fx), y0 = Math.floor(fy), x1 = Math.min(tiles - 1, x0 + 1), y1 = Math.min(tiles - 1, y0 + 1);
    const o = src[y * w + x], b = Math.min(BINS - 1, Math.floor(o * BINS));
    const top = maps[y0 * tiles + x0][b] * (1 - fx + x0) + maps[y0 * tiles + x1][b] * (fx - x0);
    const low = maps[y1 * tiles + x0][b] * (1 - fx + x0) + maps[y1 * tiles + x1][b] * (fx - x0);
    v[y * w + x] = o * (1 - mix) + mix * (top * (1 - fy + y0) + low * (fy - y0));
  }
}

function unsharp(v: Float32Array, w: number, h: number, radius: number, amount: number): void {
  const n = Math.ceil(radius * 2);
  const k = Array.from({ length: 2 * n + 1 }, (_, i) => Math.exp(-((i - n) ** 2) / (2 * (radius / 1.5) ** 2)));
  const total = k.reduce((a, b) => a + b);
  const pass = (src: Float32Array, dx: number, dy: number) => {
    const out = new Float32Array(src.length);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      let s = 0;
      for (let i = -n; i <= n; i++) s += k[i + n] * src[Math.min(h - 1, Math.max(0, y + i * dy)) * w + Math.min(w - 1, Math.max(0, x + i * dx))];
      out[y * w + x] = s / total;
    }
    return out;
  };
  const blur = pass(pass(v, 1, 0), 0, 1);
  for (let i = 0; i < v.length; i++) v[i] += amount * (v[i] - blur[i]);
}
