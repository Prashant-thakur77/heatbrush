import type { Grid } from "./grid";

const rand = (n: number) => { const v = Math.sin(n * 127.1) * 43758.5453; return v - Math.floor(v); };
const SPOTS = Float32Array.from({ length: 65536 }, (_, n) => rand(n));

/** Soft streaks along the plate, a few percent light and dark. */
export function woodGrain(g: Grid): Float32Array {
  const out = new Float32Array(g.w * g.h);
  const noise = (x: number, y: number) => {
    const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
    const r = (p: number, q: number) => SPOTS[(p * 57 + q * 131) & 65535];
    return (r(i, j) * (1 - a) + r(i + 1, j) * a) * (1 - b) + (r(i, j + 1) * (1 - a) + r(i + 1, j + 1) * a) * b;
  };
  for (let j = 0; j < g.h; j++) for (let i = 0; i < g.w; i++) {
    const x = i * g.cell, y = j * g.cell;
    const bend = y + 3 * noise(x / 26, y / 18);
    out[j * g.w + i] = 0.955 + 0.05 * noise(x / 22, bend * 1.5) + 0.03 * noise(x / 7, bend * 4) + 0.018 * (rand(i * 7.3 + j * 91.7) - 0.5);
  }
  return out;
}
