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
/** What shine may be set to, mm/s and mm */
export const SHINE_LIMITS = { speed: [5, 60], pitch: [0.1, 0.4] } as const;

/** Ironing works at the heat the top layer was printed with. */
export const shineTemp = (print: SlicedPrint) => Math.min(SHINE.hottest, Math.max(SHINE.coolest, print.nozzleTemp));

/** The nozzle polishes a little beyond its path, so shapes are drawn this much smaller. Thin lines keep their full width. */
const SHRINK = CONTACT / 2 - 0.15;

/** Longest move along the surface from one row to the next, mm */
const JOIN = 1.5;

export interface ShineSettings { temp: number; speed: number; pitch: number; trim: number; inset: number }

const settle = (print: SlicedPrint, s: Partial<ShineSettings>): ShineSettings => {
  const b = { temp: shineTemp(print), speed: SHINE.speed as number, pitch: SHINE.pitch as number, trim: 0, inset: 1, ...s };
  if (!(b.temp >= SHINE.coolest && b.temp <= SHINE.hottest)) throw new Error(`Shine works between ${SHINE.coolest} and ${SHINE.hottest} °C.`);
  const { speed, pitch } = SHINE_LIMITS;
  if (!(b.speed >= speed[0] && b.speed <= speed[1])) throw new Error(`Shine speed must be ${speed[0]} to ${speed[1]} mm/s.`);
  if (!(b.pitch >= pitch[0] && b.pitch <= pitch[1])) throw new Error(`Rows for shine must be ${pitch[0]} to ${pitch[1]} mm apart.`);
  checkTrim(b.trim);
  return b;
};

/** Which points of the top face the picture covers, clear of the plate's edge */
const covered = (want: Grid, top: Grid, inset: number): Uint8Array => {
  const edge = distanceTo(top, (v) => v === 0);
  return Uint8Array.from(edge, (d, n) => (d >= inset + top.cell && sample(want, top.x0 + (n % top.w) * top.cell, top.y0 + Math.floor(n / top.w) * top.cell) > 0.5 ? 1 : 0));
};

/** Wide parts are drawn smaller by what the nozzle adds. Thin lines give up less, so they never break into dots. */
function shrink(top: Grid, shape: Uint8Array): Uint8Array {
  if (!shape.includes(1)) throw new Error("Nothing to polish: the picture is blank, or it does not sit on the plate.");
  const deep = distanceTo({ ...top, data: Float32Array.from(shape) }, (v) => v === 0), R = Math.round(0.6 / top.cell);
  return shape.map((v, n) => {
    if (!v) return 0;
    let most = 0;
    for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) if (i * i + j * j <= R * R) most = Math.max(most, deep[n + j * top.w + i] ?? 0);
    return deep[n] >= Math.min(SHRINK, most / 2) ? 1 : 0;
  });
}

/** Rows run left to right. Each part of the shape is finished in one go, back and forth, so the head lifts as little as it can. */
function rowsOver(top: Grid, on: Uint8Array, b: ShineSettings): Run[] {
  const done: Run[] = [];
  let open: { run: Run; lo: number; hi: number }[] = [];
  const rows = Math.floor(((top.h - 1) * top.cell) / b.pitch);
  for (let r = rows; r >= 0; r--) {
    const y = top.y0 + r * b.pitch, j = Math.round((y - top.y0) / top.cell), next: typeof open = [];
    for (let i = 0; i < top.w; i++) if (on[j * top.w + i]) {
      let e = i; while (e + 1 < top.w && on[j * top.w + e + 1]) e++;
      const lo = i, hi = e, x = (n: number) => top.x0 + n * top.cell; i = e;
      if (hi - lo < 2) continue;
      // Carry on from the part above when it ended close to one end of this row.
      let best = -1, near: number = JOIN, from = lo;
      open.forEach((o, n) => { if (o.lo > hi || o.hi < lo) return; const m = o.run[o.run.length - 1]; for (const end of [lo, hi]) { const d = Math.hypot(x(end) - m.x2, y - m.y2); if (d < near) { near = d; best = n; from = end; } } });
      const [x1, x2] = from === lo ? [x(lo), x(hi)] : [x(hi), x(lo)];
      let run: Run = [];
      if (best >= 0) { run = open.splice(best, 1)[0].run; const m = run[run.length - 1]; run.push({ x1: m.x2, y1: m.y2, x2: x1, y2: y, speed: b.speed }); } else done.push(run);
      run.push({ x1, y1: y, x2, y2: y, speed: b.speed }); next.push({ run, lo, hi });
    }
    open = next;
  }
  // A dab under a millimetre is only a landing and a lift, so it is left out.
  return done.filter((q) => q.reduce((l, m) => l + Math.hypot(m.x2 - m.x1, m.y2 - m.y1), 0) >= 1);
}

/** The nearest part comes next. */
function inOrder(parts: Run[]): Run[] {
  const done = [...parts], runs: Run[] = [];
  for (let at = done[0]?.[0]; done.length;) {
    let n = 0, near = Infinity;
    done.forEach((q, k) => { const d = Math.hypot(q[0].x1 - at.x2, q[0].y1 - at.y2); if (d < near) { near = d; n = k; } });
    const [q] = done.splice(n, 1); runs.push(q); at = q[q.length - 1];
  }
  if (!runs.length) throw new Error("The lines in this picture are too thin to polish. Make it larger or bolder.");
  return runs;
}

export function planShine(want: Grid, print: SlicedPrint, s: Partial<ShineSettings> = {}): Plan {
  const b = settle(print, s), top = print.mask;
  return finish(inOrder(rowsOver(top, shrink(top, covered(want, top, b.inset)), b)), b);
}

/** Where both pictures of a two-in-one plate overlap they share it in stripes: this much for the first, then for the second, mm. The second spreads a little over its path, so it gets less. */
const STRIPES = [2, 1.2] as const;

/**
 * Two pictures in one plate. Polished rows act like brushed metal: they catch light that comes across them, not along them.
 * The first picture gets rows from left to right, so it lights up from the front. The second gets rows from front to back, so it lights up from the side.
 */
export function planTwo(first: Grid, second: Grid, print: SlicedPrint, s: Partial<ShineSettings> = {}): Plan {
  const b = settle(print, s), top = print.mask, { w, h, cell } = top;
  const one = covered(first, top, b.inset), two = covered(second, top, b.inset);
  if (!one.includes(1) || !two.includes(1)) throw new Error("Nothing to polish: one of the pictures is blank, or it does not sit on the plate.");
  const on = shrink(top, one.map((v, n) => v | two[n])), turn = (n: number) => (Math.floor(n / w) * cell) % (STRIPES[0] + STRIPES[1]) >= STRIPES[0];
  const across = on.map((v, n) => (v && one[n] && !(two[n] && turn(n)) ? 1 : 0));
  // The same rows for the second picture, planned on a plate that is turned over its diagonal, then turned back.
  const flat: Grid = { ...top, w: h, h: w, x0: top.y0, y0: top.x0, data: new Float32Array(w * h) }, along = new Uint8Array(w * h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const n = j * w + i; along[i * h + j] = on[n] && !across[n] ? 1 : 0; }
  const back = rowsOver(flat, along, b).map((r) => r.map((m) => ({ ...m, x1: m.y1, y1: m.x1, x2: m.y2, y2: m.x2 })));
  return finish([...inOrder(rowsOver(top, across, b)), ...inOrder(back)], b);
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
