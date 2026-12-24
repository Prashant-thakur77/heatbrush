import { readSliced, type SlicedPrint } from "./gcode";
import type { Grid } from "./grid";
import { defaultPicture, toneMap, type Picture, type PictureSettings } from "./image";
import { defaultBrush, planBrush, type BrushSettings, type Plan } from "./plan";
import { writeBrushed } from "./block";
import { isSet, pieces } from "./pieces";
import { planShine, planTwo, type ShineSettings } from "./shine";
import { makeGrid } from "./grid";

export const VERSION = "0.14.0";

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

/** Burn wood with many shades, or polish ordinary PLA. */
export type Finish = { shine?: false; brush?: Partial<BrushSettings> } | { shine: true; brush?: Partial<ShineSettings>; /** A second picture on the same plate, seen when the light comes from the side */ second?: Picture };

const open = (sliced: string | SlicedPrint) => (typeof sliced === "string" ? readSliced(sliced) : sliced);
const plan = (want: Grid, print: SlicedPrint, f: Finish, other?: Grid): Plan => (f.shine ? (other ? planTwo(want, other, print, f.brush) : planShine(want, print, f.brush)) : planBrush(want, print.mask, { ...defaultBrush, ...f.brush }));

/** Bare edge left around a picture on each plate of a set, mm */
export const MARGIN = 3;

/**
 * One picture for every plate on the bed, or a picture each, all with a single head swap.
 * With fewer pictures than plates, the last plates stay bare. A single picture goes on all of them.
 */
export function burnSet(pictures: Picture[], sliced: string | SlicedPrint, look: Partial<PictureSettings> = {}, f: Finish = {}): Job {
  const print = open(sliced), plates = pieces(print.mask);
  if (!pictures.length) throw new Error("Add at least one picture or name.");
  if (pictures.length > plates.length) throw new Error(`There are ${pictures.length} names for ${plates.length} ${plates.length === 1 ? "plate" : "plates"}. Print more plates, or use fewer names.`);
  const jobs = plates.slice(0, pictures.length === 1 ? plates.length : pictures.length).map((p, i) => {
    const pic = pictures.length === 1 ? pictures[0] : pictures[i], ratio = pic.width / pic.height;
    const size = Math.min(look.size ?? Infinity, p.width - 2 * MARGIN, (p.height - 2 * MARGIN) * ratio);
    const want = toneMap(pic, { ...defaultPicture, ...look, size, cx: p.x + (look.cx ?? 0), cy: p.y + (look.cy ?? 0) });
    return { want, plan: plan(want, { ...print, mask: p.mask }, f) };
  });
  const m = print.mask, want = makeGrid(m.x0, m.y0, m.x0 + (m.w - 1) * m.cell, m.y0 + (m.h - 1) * m.cell, m.cell);
  for (const j of jobs) {
    const g = j.want, i0 = Math.round((g.x0 - m.x0) / m.cell), j0 = Math.round((g.y0 - m.y0) / m.cell);
    for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) if (x + i0 >= 0 && x + i0 < want.w && y + j0 >= 0 && y + j0 < want.h) want.data[(y + j0) * want.w + x + i0] = g.data[y * g.w + x];
  }
  const all: Plan = { ...jobs[0].plan, runs: jobs.flatMap((j) => j.plan.runs), contactMm: jobs.reduce((s, j) => s + j.plan.contactMm, 0), brushSeconds: jobs.reduce((s, j) => s + j.plan.brushSeconds, 0) };
  return { print, want, plan: all, output: writeBrushed(print, all, VERSION) };
}

/** Picks the right way: one picture on one plate, or a set when there are several plates or pictures. */
export function make(pictures: Picture[], sliced: string | SlicedPrint, look: Partial<PictureSettings> = {}, f: Finish = {}): Job {
  const print = open(sliced);
  const many = pictures.length > 1 || isSet(pieces(print.mask));
  if (many && f.shine && f.second) throw new Error("Two pictures in one plate needs a file with a single plate on the bed.");
  if (many) return burnSet(pictures, print, f.shine ? { mode: "line", ...look } : look, f);
  if (!pictures.length) throw new Error("Add at least one picture or name.");
  return f.shine ? shine(pictures[0], print, look, f.brush, f.second) : burn(pictures[0], print, look, f.brush);
}

/** Picture + sliced file in, polished file out: shiny shapes on ordinary PLA, or two pictures that take turns. */
export function shine(picture: Picture, sliced: string | SlicedPrint, look: Partial<PictureSettings> = {}, brush: Partial<ShineSettings> = {}, second?: Picture): Job {
  const print = open(sliced), c = centre(print.mask);
  const fit = (p: Picture) => toneMap(p, { ...defaultPicture, mode: "line", ...look, cx: c.x + (look.cx ?? 0), cy: c.y + (look.cy ?? 0) });
  const want = fit(picture), p = plan(want, print, { shine: true, brush }, second && fit(second));
  return { print, want, plan: p, output: writeBrushed(print, p, VERSION) };
}

/** Picture + sliced file in, finished file out. */
export function burn(picture: Picture, sliced: string | SlicedPrint, look: Partial<PictureSettings> = {}, brush: Partial<BrushSettings> = {}): Job {
  const print = open(sliced);
  const c = centre(print.mask);
  const want = toneMap(picture, { ...defaultPicture, ...look, cx: c.x + (look.cx ?? 0), cy: c.y + (look.cy ?? 0) });
  const plan = planBrush(want, print.mask, { ...defaultBrush, ...brush });
  return { print, want, plan, output: writeBrushed(print, plan, VERSION) };
}

