import { distanceTo, sample, type Grid } from "./grid";
import { CONTACT, overlapGain, publishedProfile, rate, type Profile } from "./heat";

export interface BrushSettings {
  temp: number;
  /** Distance between rows, mm */
  pitch: number;
  /** mm/s */
  slowest: number;
  fastest: number;
  /** Gap kept from the edge of the top face, mm */
  inset: number;
  /** Brush height compared with the printed top face, mm. Below 0 presses in a little. */
  trim: number;
  /** Allow for heat from neighbouring rows. Off = the plain mapping, used as the baseline. */
  correct: boolean;
  profile: Profile;
  /** Polishes ordinary PLA instead of burning wood */
  shine?: boolean;
}

export const defaultBrush: BrushSettings = {
  temp: 300, pitch: 0.4, slowest: 1.5, fastest: 40, inset: 1, trim: 0, correct: true, profile: publishedProfile,
};

/** One straight brush move in contact with the surface. */
export interface Stroke { x1: number; y1: number; x2: number; y2: number; speed: number }
/** Moves made without lifting. */
export type Run = Stroke[];

export interface Plan {
  runs: Run[];
  /** Height of each run compared with the top face, mm. Left out when all runs use the trim. */
  heights?: number[];
  settings: BrushSettings;
  /** Darkest shade this setup can reach, 0-1 */
  darkest: number;
  contactMm: number;
  brushSeconds: number;
}

const DX = 0.2;
/** Blank stretches longer than this are skipped with the head lifted */
export const SKIP = 6;
const BLANK = 0.03;

/** What burning may be set to. Anything outside is refused before a file is made. °C, mm/s and mm */
export const LIMITS = { temp: [200, 300], speed: [1, 60], pitch: [0.3, 0.8], inset: 0.5 } as const;

/** Furthest the brush height may be moved, up or down, mm */
export const MOST_TRIM = 0.1;
export function checkTrim(trim: number): void { if (!(Math.abs(trim) <= MOST_TRIM + 1e-9)) throw new Error(`Brush height can move by at most ${MOST_TRIM} mm.`); }

export const darkestShade = (b: BrushSettings) => b.profile.shade((rate(b.temp) * overlapGain(b.pitch)) / b.slowest);

/** Works out a speed for every point so the finished shades match the wanted ones. */
export function planBrush(want: Grid, top: Grid, b: BrushSettings): Plan {
  const { temp, speed, pitch, inset } = LIMITS;
  if (!(b.temp >= temp[0] && b.temp <= temp[1])) throw new Error(`Brush temperature must be ${temp[0]} to ${temp[1]} °C.`);
  if (!(b.slowest >= speed[0] && b.slowest < b.fastest && b.fastest <= speed[1])) throw new Error(`Brush speeds must be between ${speed[0]} and ${speed[1]} mm/s, slowest first.`);
  if (!(b.pitch >= pitch[0] && b.pitch <= pitch[1])) throw new Error(`Row spacing must be ${pitch[0]} to ${pitch[1]} mm.`);
  checkTrim(b.trim);
  if (!(b.inset >= inset)) throw new Error(`The brush must keep at least ${inset} mm from the edge.`);
  const edge = distanceTo(top, (v) => v === 0);
  const safe: Grid = { ...top, data: edge.map((d) => (d >= b.inset + top.cell ? 1 : 0)) };

  const x0 = Math.max(want.x0, top.x0), x1 = Math.min(want.x0 + (want.w - 1) * want.cell, top.x0 + (top.w - 1) * top.cell);
  const y0 = Math.max(want.y0, top.y0), y1 = Math.min(want.y0 + (want.h - 1) * want.cell, top.y0 + (top.h - 1) * top.cell);
  const cols = Math.floor((x1 - x0) / DX) + 1;
  const rows = Math.floor((y1 - y0) / b.pitch) + 1;
  if (!(cols > 1 && rows > 1)) throw new Error("The picture does not sit on the plate.");

  const darkest = darkestShade(b);
  const k = rate(b.temp);
  const sMin = 1 / b.fastest, sMax = 1 / b.slowest;
  const goal = new Float64Array(cols * rows);
  const on = new Uint8Array(cols * rows);
  let any = false;
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const x = x0 + i * DX, y = y0 + j * b.pitch, n = j * cols + i;
    if (cellAt(safe, x, y) !== 1) continue;
    const shade = sample(want, x, y) * darkest;
    on[n] = 1;
    goal[n] = b.profile.dose(shade);
    if (shade > BLANK * darkest) any = true;
  }
  if (!any) throw new Error("Nothing to burn: the picture is blank, or it does not sit on the plate.");

  // Lift over long blank stretches.
  const blankDose = b.profile.dose(BLANK * darkest);
  for (let j = 0; j < rows; j++) {
    let i = 0;
    while (i < cols) {
      if (!on[j * cols + i] || goal[j * cols + i] > blankDose) { i++; continue; }
      let e = i;
      while (e < cols && on[j * cols + e] && goal[j * cols + e] <= blankDose) e++;
      const open = i === 0 || !on[j * cols + i - 1] || e === cols || !on[j * cols + e];
      if (open || (e - i) * DX > SKIP) for (let q = i; q < e; q++) on[j * cols + q] = 0;
      i = e;
    }
  }

  // Plain mapping: the speed a large flat patch of this shade would need.
  const gain = k * overlapGain(b.pitch);
  let s: Float64Array = new Float64Array(cols * rows);
  for (let n = 0; n < s.length; n++) s[n] = on[n] ? Math.min(sMax, Math.max(sMin, goal[n] / gain)) : 0;

  if (b.correct) {
    const fineGoal = new Float64Array(cols * (2 * rows - 1));
    for (let n = 0; n < fineGoal.length; n++) {
      const j = Math.floor(n / cols), i = n - j * cols;
      fineGoal[n] = j % 2 ? b.profile.dose(sample(want, x0 + i * DX, y0 + (j * b.pitch) / 2) * darkest) : goal[(j >> 1) * cols + i];
    }
    s = solve(s, fineGoal, on, cols, rows, b, k, sMin, sMax);
  }

  const runs = toRuns(s, on, cols, rows, x0, y0, b);
  let contactMm = 0, brushSeconds = 0;
  for (const r of runs) for (const m of r) { const l = Math.hypot(m.x2 - m.x1, m.y2 - m.y1); contactMm += l; brushSeconds += l / m.speed; }
  return { runs, settings: b, darkest, contactMm, brushSeconds };
}

const cellAt = (g: Grid, x: number, y: number) => {
  const i = Math.round((x - g.x0) / g.cell), j = Math.round((y - g.y0) / g.cell);
  return i < 0 || j < 0 || i >= g.w || j >= g.h ? 0 : g.data[j * g.w + i];
};

/**
 * Least squares on the visible shade: nudge every speed downhill until the predicted shades stop improving.
 * Shades are compared on the rows and halfway between them. Speeds stay inside the limits at every step.
 * A light pull towards the plain mapping (LAMBDA) stops ripples that the wide nozzle could not show anyway.
 */
const LAMBDA = 0.003;
function solve(plain: Float64Array, goal: Float64Array, on: Uint8Array, cols: number, rows: number, b: BrushSettings, k: number, sMin: number, sMax: number) {
  const shadeOf = table(b.profile);
  const fineRows = 2 * rows - 1;
  const want = goal.map((d) => shadeOf(d)[0]);
  const gain = k * overlapGain(b.pitch);
  let s = plain, prev = plain, best = plain, bestErr = Infinity, lastErr = Infinity, t = 1, stepSize = 0;
  const pull = new Float64Array(cols * fineRows);
  for (let round = 0; round < 60; round++) {
    const tn = (1 + Math.sqrt(1 + 4 * t * t)) / 2;
    const look = s.map((v, n) => (on[n] ? Math.min(sMax, Math.max(sMin, v + ((t - 1) / tn) * (v - prev[n]))) : 0));
    const got = spread(look, cols, rows, b.pitch, fineRows, b.pitch / 2);
    let err = 0, steep = 0;
    for (let n = 0; n < got.length; n++) {
      if (!goalOn(on, cols, rows, n)) { pull[n] = 0; continue; }
      const [shade, slope] = shadeOf(got[n] * k);
      const miss = shade - want[n];
      err += miss * miss;
      pull[n] = miss * slope * k;
      if (slope > steep) steep = slope;
    }
    if (err < bestErr) { bestErr = err; best = look; }
    if (!stepSize) stepSize = 1 / (2 * (gain * steep) ** 2 * (1 + LAMBDA));
    t = err > lastErr ? 1 : tn;
    lastErr = err;
    const back = spread(pull, cols, fineRows, b.pitch / 2, rows, b.pitch);
    const hold = LAMBDA * 2 * (gain * steep) ** 2;
    prev = s;
    s = look.map((v, n) => (on[n] ? Math.min(sMax, Math.max(sMin, v - stepSize * (back[n] + hold * (v - plain[n])))) : 0));
  }
  return best;
}

/** A half row counts when both rows beside it are brushed. */
const goalOn = (on: Uint8Array, cols: number, rows: number, n: number) => {
  const j = Math.floor(n / cols), i = n - j * cols;
  const lo = j >> 1, hi = Math.min(rows - 1, (j + 1) >> 1);
  return on[lo * cols + i] === 1 && on[hi * cols + i] === 1;
};

/** Shade and slope for a dose, from a table so the solver stays quick. */
function table(p: Profile): (dose: number) => [number, number] {
  const N = 2000, TOP = 1.2;
  const v = Float64Array.from({ length: N + 2 }, (_, i) => p.shade((i / N) * TOP));
  return (dose) => {
    const x = Math.min(N - 1e-6, (Math.max(0, dose) / TOP) * N), i = Math.floor(x);
    const slope = ((v[i + 1] - v[i]) * N) / TOP;
    return [v[i] + (x - i) * (v[i + 1] - v[i]), slope];
  };
}

/**
 * Slides the round contact patch along rows of slowness and adds up the heat on another set of rows.
 */
function spread(s: Float64Array, cols: number, rowsIn: number, stepIn: number, rowsOut: number, stepOut: number): Float64Array {
  const R = CONTACT / 2;
  const out = new Float64Array(cols * rowsOut);
  const sums = new Float64Array(cols + 1);
  for (let j = 0; j < rowsIn; j++) {
    for (let i = 0; i < cols; i++) sums[i + 1] = sums[i] + s[j * cols + i];
    const y = j * stepIn;
    for (let t = Math.max(0, Math.ceil((y - R) / stepOut)); t < rowsOut && t * stepOut < y + R; t++) {
      const half = Math.sqrt(Math.max(0, R * R - (t * stepOut - y) ** 2)) / DX;
      for (let i = 0; i < cols; i++) out[t * cols + i] += ((upTo(sums, s, j, cols, i + 0.5 + half) - upTo(sums, s, j, cols, i + 0.5 - half)) * DX) / CONTACT;
    }
  }
  return out;
}

/** Sum of a row up to a fractional sample */
function upTo(sums: Float64Array, s: Float64Array, j: number, cols: number, p: number): number {
  if (p <= 0) return 0;
  if (p >= cols) return sums[cols];
  const i = Math.floor(p);
  return sums[i] + (p - i) * s[j * cols + i];
}

function toRuns(s: Float64Array, on: Uint8Array, cols: number, rows: number, x0: number, y0: number, b: BrushSettings): Run[] {
  const runs: Run[] = [];
  let open: Run | undefined;
  let right = true;
  // From the back of the plate to the front, so the picture appears from its top.
  for (let j = rows - 1; j >= 0; j--) {
    const spans: [number, number][] = [];
    for (let i = 0; i < cols; i++) if (on[j * cols + i]) { let e = i; while (e + 1 < cols && on[j * cols + e + 1]) e++; if (e - i >= 2) spans.push([i, e]); i = e; }
    if (!spans.length) { open = undefined; continue; }
    if (!right) spans.reverse();
    const y = y0 + j * b.pitch;
    for (const [lo, hi] of spans) {
      const moves: Stroke[] = [];
      const dir = right ? 1 : -1;
      let at = right ? lo : hi;
      const end = right ? hi : lo;
      while (at !== end) {
        // Extend while the speed stays within 4%, at least 0.4 mm.
        let to = at, time = 0, first = 0;
        while (to !== end) {
          const slow = (s[j * cols + to] + s[j * cols + to + dir]) / 2;
          const n = Math.abs(to - at);
          if (n === 0) first = slow;
          else if (n >= 2 && Math.abs(slow / first - 1) > 0.04) break;
          time += slow * DX;
          to += dir;
        }
        const len = Math.abs(to - at) * DX;
        moves.push({ x1: x0 + at * DX, y1: y, x2: x0 + to * DX, y2: y, speed: Math.min(b.fastest, Math.max(b.slowest, len / time)) });
        at = to;
      }
      const last = open?.[open.length - 1];
      const step = last ? Math.hypot(moves[0].x1 - last.x2, y - last.y2) : Infinity;
      if (open && step <= 1.2) {
        open.push({ x1: last!.x2, y1: last!.y2, x2: moves[0].x1, y2: y, speed: b.fastest }, ...moves);
      } else { open = moves; runs.push(open); }
    }
    right = !right;
  }
  return runs;
}
