import { likeGrid, type Grid } from "./grid";
import { CONTACT, rate, type Profile } from "./heat";
import type { Stroke } from "./plan";

/** Adds up the heat each point gets from these moves. */
export function addDose(dose: Grid, strokes: Iterable<Stroke>, temp: number): void {
  const R = CONTACT / 2;
  const k = rate(temp) / CONTACT;
  for (const s of strokes) {
    const len = Math.hypot(s.x2 - s.x1, s.y2 - s.y1);
    if (len < 1e-9) continue;
    const ux = (s.x2 - s.x1) / len, uy = (s.y2 - s.y1) / len;
    const i0 = Math.max(0, Math.ceil((Math.min(s.x1, s.x2) - R - dose.x0) / dose.cell));
    const i1 = Math.min(dose.w - 1, Math.floor((Math.max(s.x1, s.x2) + R - dose.x0) / dose.cell));
    const j0 = Math.max(0, Math.ceil((Math.min(s.y1, s.y2) - R - dose.y0) / dose.cell));
    const j1 = Math.min(dose.h - 1, Math.floor((Math.max(s.y1, s.y2) + R - dose.y0) / dose.cell));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const px = dose.x0 + i * dose.cell - s.x1, py = dose.y0 + j * dose.cell - s.y1;
      const along = px * ux + py * uy, off = px * uy - py * ux;
      const c2 = R * R - off * off;
      if (c2 <= 0) continue;
      const c = Math.sqrt(c2);
      const touch = Math.min(len, along + c) - Math.max(0, along - c);
      if (touch > 0) dose.data[j * dose.w + i] += (touch / s.speed) * k;
    }
  }
}

/** Predicted shade, 0-1, at every point. */
export function shadesFrom(strokes: Iterable<Stroke>, like: Grid, temp: number, profile: Profile): Grid {
  const g = likeGrid(like);
  addDose(g, strokes, temp);
  for (let i = 0; i < g.data.length; i++) g.data[i] = profile.shade(g.data[i]);
  return g;
}

/** Root-mean-square colour error, Delta E, between wanted and predicted shades. */
export function rmsError(want: Grid, got: Grid, darkest: number, profile: Profile, margin = 1): number {
  const m = Math.round(margin / want.cell);
  let sum = 0, n = 0;
  for (let j = m; j < want.h - m; j++) for (let i = m; i < want.w - m; i++) {
    const p = j * want.w + i;
    sum += (want.data[p] * darkest - got.data[p]) ** 2;
    n++;
  }
  return Math.sqrt(sum / n) * profile.maxDeltaE;
}
