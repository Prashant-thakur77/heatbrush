import { distanceTo, sample, type Grid } from "./grid";
import { RefusedFile, type SlicedPrint } from "./gcode";
import { centre } from "./job";
import { CONTACT } from "./heat";
import { checkTrim, defaultBrush, type BrushSettings, type Plan, type Run } from "./plan";

/**
 * Shine: the same empty hot head, on any PLA.
 * It passes over chosen parts of the top face at print heat, so those parts turn smooth and glossy next to the matt rest.
 * Nothing burns, so there is one speed and no shades: a spot is shiny or it is not.
 */
export const SHINE = { speed: 20, pitch: 0.2, coolest: 200, hottest: 260 } as const;

/** Ironing works at the heat the top layer was printed with. */
export const shineTemp = (print: SlicedPrint) => Math.min(SHINE.hottest, Math.max(SHINE.coolest, print.nozzleTemp));

/** The nozzle polishes a little beyond its path, so shapes are drawn this much smaller. Thin lines keep their full width. */
const SHRINK = CONTACT / 2 - 0.15;

export interface ShineSettings { temp: number; speed: number; pitch: number; trim: number; inset: number }

export function planShine(want: Grid, print: SlicedPrint, s: Partial<ShineSettings> = {}): Plan {
  const b = { temp: shineTemp(print), speed: SHINE.speed as number, pitch: SHINE.pitch as number, trim: 0, inset: 1, ...s };
  if (!(b.temp >= SHINE.coolest && b.temp <= SHINE.hottest)) throw new Error(`Shine works between ${SHINE.coolest} and ${SHINE.hottest} °C.`);
  if (!(b.speed >= 5 && b.speed <= 60)) throw new Error("Shine speed must be 5 to 60 mm/s.");
  if (!(b.pitch >= 0.1 && b.pitch <= 0.4)) throw new Error("Rows for shine must be 0.1 to 0.4 mm apart.");
  checkTrim(b.trim);
  const top = print.mask, edge = distanceTo(top, (v) => v === 0);
  const shape: Grid = { ...top, data: Float32Array.from(edge, (d, n) => (d >= b.inset + top.cell && sample(want, top.x0 + (n % top.w) * top.cell, top.y0 + Math.floor(n / top.w) * top.cell) > 0.5 ? 1 : 0)) };
  const deep = distanceTo(shape, (v) => v === 0), core: Grid = { ...shape, data: deep.map((d) => (d >= SHRINK ? 1 : 0)) };
  if (!shape.data.includes(1)) throw new Error("Nothing to polish: the picture is blank, or it does not sit on the plate.");
  const reach = core.data.includes(1) ? distanceTo(core, (v) => v === 1) : core.data.map(() => Infinity);
  const on = shape.data.map((v, n) => (v && (core.data[n] || reach[n] > SHRINK + 2 * top.cell) ? 1 : 0));

  const runs: Run[] = [];
  let open: Run | undefined, right = true;
  const rows = Math.floor(((top.h - 1) * top.cell) / b.pitch);
  for (let r = rows; r >= 0; r--) {
    const y = top.y0 + r * b.pitch, j = Math.round((y - top.y0) / top.cell), spans: [number, number][] = [];
    for (let i = 0; i < top.w; i++) if (on[j * top.w + i]) { let e = i; while (e + 1 < top.w && on[j * top.w + e + 1]) e++; if (e - i >= 2) spans.push([i, e]); i = e; }
    if (!spans.length) { open = undefined; continue; }
    if (!right) spans.reverse();
    for (const [lo, hi] of spans) {
      const [x1, x2] = (right ? [lo, hi] : [hi, lo]).map((i) => top.x0 + i * top.cell), last = open?.[open.length - 1];
      if (open && Math.hypot(x1 - last!.x2, y - last!.y2) <= 0.8) open.push({ x1: last!.x2, y1: last!.y2, x2: x1, y2: y, speed: b.speed });
      else { open = []; runs.push(open); }
      open.push({ x1, y1: y, x2, y2: y, speed: b.speed });
    }
    right = !right;
  }
  if (!runs.length) throw new Error("The lines in this picture are too thin to polish. Make it larger or bolder.");
  return finish(runs, b);
}

const finish = (runs: Run[], b: Pick<ShineSettings, "temp" | "speed" | "pitch" | "trim">, heights?: number[]): Plan => {
  const settings: BrushSettings = { ...defaultBrush, temp: b.temp, pitch: b.pitch, slowest: b.speed, fastest: b.speed, trim: b.trim, shine: true };
  let contactMm = 0, brushSeconds = 0;
  for (const m of runs.flat()) { const l = Math.hypot(m.x2 - m.x1, m.y2 - m.y1); contactMm += l; brushSeconds += l / m.speed; }
  return { runs, heights, settings, darkest: 1, contactMm, brushSeconds };
};

/** The shine test, on the same 80 x 32 mm plate: five speeds across, three heights down. */
export const SHINE_TEST = { width: 80, height: 32, speeds: [10, 15, 20, 30, 45], heights: [0, -0.05, -0.1], patch: 7, stepX: 14.5, stepY: 9.5 } as const;

export function planShineTest(print: SlicedPrint, temp = shineTemp(print)): Plan {
  const c = centre(print.mask), T = SHINE_TEST;
  if (Math.abs(c.width - T.width) > 1 || Math.abs(c.height - T.height) > 1) throw new RefusedFile(`The test needs the 80 x 32 mm test plate, lying the long way left to right. This top face is ${Math.round(c.width)} x ${Math.round(c.height)} mm.`);
  const runs: Run[] = [], heights: number[] = [], rows = Math.round(T.patch / SHINE.pitch);
  T.heights.forEach((h, down) => T.speeds.forEach((speed, across) => {
    const x0 = c.x + (across - 2) * T.stepX - T.patch / 2, y0 = c.y + (1 - down) * T.stepY - T.patch / 2, run: Run = [];
    for (let j = 0; j <= rows; j++) {
      const y = y0 + j * SHINE.pitch, [a, b] = j % 2 ? [x0 + T.patch, x0] : [x0, x0 + T.patch];
      if (j) run.push({ x1: a, y1: y - SHINE.pitch, x2: a, y2: y, speed });
      run.push({ x1: a, y1: y, x2: b, y2: y, speed });
    }
    runs.push(run); heights.push(h);
  }));
  return finish(runs, { temp, speed: SHINE.speed, pitch: SHINE.pitch, trim: 0 }, heights);
}
