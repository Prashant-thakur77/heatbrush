import { CONTACT, DARKEST_PUBLISHED, rate, type Profile } from "./heat";
import type { WrittenStrokes } from "./readback";

/** Why one spot of a plate looks the way it does, worked out from the finished file. */
export interface Spot {
  /** Line of the file with the stroke that warms this spot most, counted from 1 */
  line: number;
  /** Speed of that stroke, mm/s */
  speed: number;
  /** Rows that touch the spot, and the seconds they touch it */
  rows: number;
  seconds: number;
  /** Part of the heat that comes from the rows beside it, 0 to 1 */
  beside: number;
  /** One pass at this speed and 340 °C, as in the lab, gives the same heat, mm/s */
  like: number;
  /** Shade, 0 to 1, and the change in colour it stands for, Delta E */
  shade: number;
  deltaE: number;
  /** Darker than any sample with a published colour, so the colour itself is a guess */
  guess: boolean;
}

/** Strokes this close to being on one line belong to the same row, mm */
const SAME = 0.05;

/** Adds up what every stroke does to one spot. The sum is the one that draws the preview. */
export function askSpot(s: WrittenStrokes, x: number, y: number, profile: Profile): Spot | undefined {
  const R = CONTACT / 2, k = rate(s.temp) / CONTACT;
  const rows: { off: number; ux: number; uy: number; heat: number }[] = [];
  let heat = 0, seconds = 0, best = 0, at = -1;
  for (let i = 0; i < s.count; i++) {
    const [x1, y1, x2, y2, speed] = s.data.subarray(i * 5, i * 5 + 5);
    if (Math.min(y1, y2) - R > y || Math.max(y1, y2) + R < y || Math.min(x1, x2) - R > x || Math.max(x1, x2) + R < x) continue;
    const len = Math.hypot(x2 - x1, y2 - y1);
    if (len < 1e-9) continue;
    let ux = (x2 - x1) / len, uy = (y2 - y1) / len;
    const along = (x - x1) * ux + (y - y1) * uy, side = (x - x1) * uy - (y - y1) * ux, c2 = R * R - side * side;
    if (c2 <= 0) continue;
    const c = Math.sqrt(c2), touch = Math.min(len, along + c) - Math.max(0, along - c);
    if (touch <= 0) continue;
    const add = (touch / speed) * k;
    heat += add; seconds += touch / speed;
    if (add > best) { best = add; at = i; }
    // Rows run both ways, so a row is known by where it lies and not by its direction.
    let off = side;
    if (ux < -1e-6 || (Math.abs(ux) <= 1e-6 && uy < 0)) { ux = -ux; uy = -uy; off = -off; }
    const row = rows.find((r) => Math.abs(r.off - off) < SAME && Math.abs(r.ux * uy - r.uy * ux) < 0.2);
    if (row) row.heat += add; else rows.push({ off, ux, uy, heat: add });
  }
  if (at < 0) return undefined;
  const shade = profile.shade(heat), deltaE = shade * profile.maxDeltaE;
  return { line: s.lines[at], speed: s.data[at * 5 + 4], rows: rows.length, seconds, beside: 1 - Math.max(...rows.map((r) => r.heat)) / heat, like: 1 / heat, shade, deltaE, guess: !profile.measured && deltaE > DARKEST_PUBLISHED };
}

/** One line of a file, counted from 1, without cutting up the whole text. */
export function lineOf(text: string, n: number): string {
  let from = 0;
  for (let i = 1; i < n; i++) { from = text.indexOf("\n", from) + 1; if (!from) return ""; }
  const to = text.indexOf("\n", from);
  return text.slice(from, to < 0 ? undefined : to).trim();
}
