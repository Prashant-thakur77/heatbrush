import type { Grid } from "./grid";

/** One separate plate on the bed. */
export interface Piece { x: number; y: number; width: number; height: number; mask: Grid }

/** Finds the separate plates in a print, from the back left to the front right. Crumbs under 10 mm are left out. */
export function pieces(top: Grid): Piece[] {
  const label = new Int32Array(top.data.length), found: Piece[] = [], stack: number[] = [];
  for (let start = 0; start < label.length; start++) {
    if (!top.data[start] || label[start]) continue;
    const id = found.length + 1, data = new Float32Array(top.data.length);
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    label[start] = id; stack.push(start);
    while (stack.length) {
      const n = stack.pop()!, i = n % top.w, j = (n - i) / top.w;
      data[n] = 1; x0 = Math.min(x0, i); x1 = Math.max(x1, i); y0 = Math.min(y0, j); y1 = Math.max(y1, j);
      for (const [m, ok] of [[n - 1, i > 0], [n + 1, i < top.w - 1], [n - top.w, j > 0], [n + top.w, j < top.h - 1]] as const) if (ok && top.data[m] && !label[m]) { label[m] = id; stack.push(m); }
    }
    found.push({ x: top.x0 + ((x0 + x1) / 2) * top.cell, y: top.y0 + ((y0 + y1) / 2) * top.cell, width: (x1 - x0) * top.cell, height: (y1 - y0) * top.cell, mask: { ...top, data } });
  }
  const big = found.filter((p) => p.width >= 10 && p.height >= 10);
  // Plates that overlap in height stand in one row.
  return big.sort((a, b) => (Math.abs(a.y - b.y) > Math.min(a.height, b.height) / 2 ? b.y - a.y : a.x - b.x));
}

/** Several plates of about the same size, so each should get its own picture. A frame with a small badge beside it is not a set. */
export function isSet(all: Piece[]): boolean {
  const area = all.map((p) => p.width * p.height);
  return all.length > 1 && Math.min(...area) > 0.4 * Math.max(...area);
}
