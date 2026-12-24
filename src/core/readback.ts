import { BLOCK_END, BLOCK_START } from "./u1";
import { words } from "./gcode";

/** Brush moves as written in a finished file: x1, y1, x2, y2, speed for each. `lines` says on which line of the file each one stands, counted from 1. */
export interface WrittenStrokes { data: Float32Array; count: number; temp: number; topZ: number; seconds: number; lines: Uint32Array }

export function strokesFromFile(text: string): WrittenStrokes {
  const a = text.indexOf(BLOCK_START), z = text.indexOf(BLOCK_END);
  if (a < 0 || z < a) throw new Error("This file has no brush step.");
  const lines = text.slice(a, z).split("\n");
  let first = 1;
  for (let i = text.indexOf("\n"); i >= 0 && i < a; i = text.indexOf("\n", i + 1)) first++;
  const from = lines.indexOf("; brushing"), to = lines.indexOf("; brushing done");
  let temp = 0;
  for (const l of lines) { const m = /^M109 S(\d+(?:\.\d+)?) T3 A0/.exec(l); if (m) temp = Number(m[1]); }
  let topZ = Infinity;
  for (let i = from; i < to; i++) { const m = / Z([\d.]+)/.exec(lines[i]); if (m) topZ = Math.min(topZ, Number(m[1])); }
  const out: number[] = [], at: number[] = [];
  let x = 0, y = 0, h = Infinity, feed = 0, seconds = 0;
  for (let i = from + 1; i < to; i++) {
    if (!lines[i].startsWith("G1")) continue;
    const w = words(lines[i]);
    const nx = w.X ?? x, ny = w.Y ?? y, nh = w.Z ?? h;
    feed = w.F ?? feed;
    // The test plate brushes at a few heights, all well below the 0.8 mm travel height.
    if (h < topZ + 0.25 && nh < topZ + 0.25) { out.push(x, y, nx, ny, feed / 60); at.push(first + i); seconds += Math.hypot(nx - x, ny - y) / (feed / 60); }
    x = nx; y = ny; h = nh;
  }
  return { data: Float32Array.from(out), count: out.length / 5, temp, topZ, seconds, lines: Uint32Array.from(at) };
}
