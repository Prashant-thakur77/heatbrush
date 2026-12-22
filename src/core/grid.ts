/** A rectangular field of numbers on the print bed. Cell (0,0) is centred on (x0, y0); y grows away from the user. */
export interface Grid {
  x0: number;
  y0: number;
  cell: number;
  w: number;
  h: number;
  data: Float32Array;
}

export function makeGrid(x0: number, y0: number, x1: number, y1: number, cell: number): Grid {
  const w = Math.max(1, Math.round((x1 - x0) / cell) + 1);
  const h = Math.max(1, Math.round((y1 - y0) / cell) + 1);
  return { x0, y0, cell, w, h, data: new Float32Array(w * h) };
}

export const likeGrid = (g: Grid): Grid => ({ ...g, data: new Float32Array(g.data.length) });

/** Bilinear value at a bed position; outside the grid it is 0. */
export function sample(g: Grid, x: number, y: number): number {
  const fx = (x - g.x0) / g.cell;
  const fy = (y - g.y0) / g.cell;
  const ix = Math.floor(fx);
  const iy = Math.floor(fy);
  const tx = fx - ix;
  const ty = fy - iy;
  const at = (i: number, j: number) => (i < 0 || j < 0 || i >= g.w || j >= g.h ? 0 : g.data[j * g.w + i]);
  return (at(ix, iy) * (1 - tx) + at(ix + 1, iy) * tx) * (1 - ty) + (at(ix, iy + 1) * (1 - tx) + at(ix + 1, iy + 1) * tx) * ty;
}

/** Distance in mm from every cell to the nearest cell where `inside` is true (exact Euclidean transform). */
export function distanceTo(g: Grid, inside: (v: number) => boolean): Float32Array {
  const { w, h, cell } = g;
  const INF = 1e12;
  const d = new Float64Array(w * h);
  for (let i = 0; i < d.length; i++) d[i] = inside(g.data[i]) ? 0 : INF;
  const n = Math.max(w, h);
  const f = new Float64Array(n);
  const v = new Int32Array(n);
  const z = new Float64Array(n + 1);
  const pass = (count: number, stride: number, offset: number) => {
    for (let q = 0; q < count; q++) f[q] = d[offset + q * stride];
    let k = 0;
    v[0] = 0;
    z[0] = -INF;
    z[1] = INF;
    for (let q = 1; q < count; q++) {
      let s: number;
      do {
        const r = v[k];
        s = (f[q] + q * q - (f[r] + r * r)) / (2 * q - 2 * r);
      } while (s <= z[k] && --k >= 0);
      k++;
      v[k] = q;
      z[k] = s;
      z[k + 1] = INF;
    }
    k = 0;
    for (let q = 0; q < count; q++) {
      while (z[k + 1] < q) k++;
      d[offset + q * stride] = (q - v[k]) ** 2 + f[v[k]];
    }
  };
  for (let i = 0; i < w; i++) pass(h, w, i);
  for (let j = 0; j < h; j++) pass(w, 1, j * w);
  const out = new Float32Array(w * h);
  for (let i = 0; i < out.length; i++) out[i] = Math.sqrt(d[i]) * cell;
  return out;
}
