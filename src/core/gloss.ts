import type { RGB } from "./colour";
import type { Grid } from "./grid";
import { overlapGain, rate } from "./heat";
import { SHINE } from "./shine";

/** Where the lamp's reflection sits on the plate, 0 to 1 from the left and from the front */
export interface Light { x: number; y: number }

/** Filament colours to try the preview in */
export const FILAMENTS: Record<string, RGB> = { Black: [38, 40, 46], Red: [186, 38, 40], Orange: [226, 98, 44], Blue: [32, 82, 168], Green: [32, 112, 82], White: [226, 226, 220] };

/** Top layer lines run at 45 degrees, this far apart, mm */
const LINE = 0.42;

/**
 * Draws a plate of ordinary PLA with polished parts, as a lamp would show it.
 * It is a drawing of matt and gloss, not a measurement: `cover` says how much of each point was polished, 0 to 1.
 */
export function paintGloss(px: Uint8ClampedArray, mask: Grid, cover: Float32Array, base: RGB, light: Light = { x: 0.36, y: 0.62 }, from = 0, to = mask.h - 1, other?: Float32Array): void {
  const { w, h, cell, data: m } = mask, W = w * cell, H = h * cell;
  const bell = (d: number, s: number) => Math.exp(-(d * d) / (s * s));
  // A round soft glow on the matt part. On the polished part a tall streak, because the rows run left to right.
  const wide = new Float32Array(w), thin = new Float32Array(w), second = new Float32Array(w);
  for (let i = 0; i < w; i++) { const d = (i / w - light.x) * (W / Math.max(W, H)); wide[i] = bell(d, 0.6); thin[i] = bell(d, 0.2); second[i] = bell(d - 0.36, 0.05) + bell(d + 0.42, 0.04); }
  // Two pictures: each lights up when the lamp stands across its rows, and falls back to almost matt when it stands along them.
  const front = other ? fromFront(light) : 1, side = 1 - front;
  for (let j = from; j <= to; j++) {
    const d = (j / h - light.y) * (H / Math.max(W, H)), soft = bell(d, 0.6), tall = bell(d, 0.85), row = 0.985 + 0.03 * (j & 1);
    for (let i = 0; i < w; i++) {
      const n = j * w + i, o = ((h - 1 - j) * w + i) * 4;
      if (!m[n]) { px[o + 3] = 0; continue; }
      const c = cover[n], line = ((i + j) * cell * Math.SQRT1_2) / LINE, ridge = Math.abs((line - Math.floor(line)) * 2 - 1);
      const mattK = 0.82 + 0.12 * ridge, mattW = 15 + 34 * wide[i] * soft;
      const shineK = 0.66 * row, shineW = 225 * thin[i] * tall + 80 * second[i] * tall + 10;
      if (other) {
        const a = c * front, b = other[n] * side, lit = Math.min(1, a + b), dull = Math.min(1, c + other[n]) * 0.22, glow = 95 + 90 * (a >= b ? bell((i / w - light.x) * 0.7, 0.5) : bell((j / h - light.y) * 0.7, 0.5));
        const k = mattK * (1 - 0.3 * dull), add = mattW + (glow - mattW) * lit;
        for (let q = 0; q < 3; q++) px[o + q] = base[q] * k + add * (0.5 + base[q] / 520);
        px[o + 3] = 255; continue;
      }
      const k = mattK + (shineK - mattK) * c, add = mattW + (shineW - mattW) * c;
      for (let q = 0; q < 3; q++) px[o + q] = base[q] * k + add * (0.5 + base[q] / 520);
      px[o + 3] = 255;
    }
  }
}

/** How much the lamp stands in front of the plate, 1, or beside it, 0. Seen from the middle of the plate. */
export const fromFront = (light: Light): number => {
  const x = light.x - 0.5, y = light.y - 0.5, r = Math.hypot(x, y), t = r < 1e-3 ? 0.5 : (y * y) / (r * r), s = t * t * (3 - 2 * t);
  return s * s * (3 - 2 * s);
};

/** The preview counts every pass at this speed, mm/s, because how speed changes the gloss is not known yet. */
export const PASS = 20;
/** What full rows add up to in the preview's own sum, taken at 300 °C where the sum is defined */
const FULL = (overlapGain(SHINE.pitch) * rate(300)) / PASS;
/** Turns the passes of a shine file into cover, 0 to 1. */
export const coverFrom = (dose: Float32Array): Float32Array => dose.map((d) => { const t = Math.min(1, Math.max(0, (d / FULL - 0.12) / 0.5)); return t * t * (3 - 2 * t); });

/** The stroke where the second picture of a two-in-one plate begins. Rows of the first run left to right, so it follows the last long one of those. */
export function secondFrom({ data, count }: { data: Float32Array; count: number }): number {
  let n = count;
  for (; n > 0; n--) { const o = (n - 1) * 5, dx = Math.abs(data[o + 2] - data[o]), dy = Math.abs(data[o + 3] - data[o + 1]); if (dx > 1.5 * dy && dx > 0.7) break; }
  return n;
}
