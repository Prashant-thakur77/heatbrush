import { readSliced, type SlicedPrint } from "./gcode";
import type { Grid } from "./grid";
import { defaultPicture, toneMap, type Picture, type PictureSettings } from "./image";
import { defaultBrush, planBrush, type BrushSettings, type Plan } from "./plan";
import { writeBrushed } from "./block";

export const VERSION = "0.1.0";

/** Settings for a burn in under half an hour: longest side in mm, lighter, in an oval. */
export const QUICK = { size: 40, slowest: 2 } as const;

export interface Job { print: SlicedPrint; want: Grid; plan: Plan; output: string }

/** Middle of the printed top face. */
export function centre(top: Grid): { x: number; y: number; width: number; height: number } {
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (let j = 0; j < top.h; j++) for (let i = 0; i < top.w; i++) if (top.data[j * top.w + i]) {
    x0 = Math.min(x0, i); x1 = Math.max(x1, i); y0 = Math.min(y0, j); y1 = Math.max(y1, j);
  }
  return { x: top.x0 + ((x0 + x1) / 2) * top.cell, y: top.y0 + ((y0 + y1) / 2) * top.cell, width: (x1 - x0) * top.cell, height: (y1 - y0) * top.cell };
}

/** Picture + sliced file in, finished file out. */
export function burn(picture: Picture, sliced: string | SlicedPrint, look: Partial<PictureSettings> = {}, brush: Partial<BrushSettings> = {}): Job {
  const print = typeof sliced === "string" ? readSliced(sliced) : sliced;
  const c = centre(print.mask);
  const want = toneMap(picture, { ...defaultPicture, ...look, cx: c.x + (look.cx ?? 0), cy: c.y + (look.cy ?? 0) });
  const plan = planBrush(want, print.mask, { ...defaultBrush, ...brush });
  return { print, want, plan, output: writeBrushed(print, plan, VERSION) };
}

