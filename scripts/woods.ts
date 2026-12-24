/**
 * What if the wood does not behave like our heat model? 100 made-up woods and nozzles, with other physics than the planner uses.
 * For each one: draw a picture with the published shades, then print the test plate, photograph it, learn from it and draw the picture again.
 * npm run woods    writes docs/evidence/woods.json (a few minutes)
 */
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { readTestPhoto, loadProfile, toProfile } from "../src/core/calibrate";
import { labToRgb, type Lab } from "../src/core/colour";
import { readSliced } from "../src/core/gcode";
import { likeGrid, type Grid } from "../src/core/grid";
import { publishedProfile, type Profile } from "../src/core/heat";
import { burn, centre } from "../src/core/job";
import type { Plan } from "../src/core/plan";
import { planTestPlate } from "../src/core/testplate";
import { readPicture } from "../src/cli/files";
import { fakePhoto } from "./fake-photo";

const COUNT = Number(process.env.WOODS ?? 100), root = fileURLToPath(new URL("..", import.meta.url)), KELVIN = 273.15, GAS = 8.314e-3;
let seed = 20261224;
const rand = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
const between = (a: number, b: number) => a + (b - a) * rand();
const round = (v: number, n = 1) => Math.round(v * 10 ** n) / 10 ** n;

/** 1 - erf(x), good to seven digits */
function erfc(x: number): number {
  if (x < 0) return 2 - erfc(-x);
  const t = 1 / (1 + 0.5 * x);
  return t * Math.exp(-x * x - 1.26551223 + t * (1.00002368 + t * (0.37409196 + t * (0.09678418 + t * (-0.18628806 + t * (0.27886807 + t * (-1.13520398 + t * (1.48851587 + t * (-0.82215223 + t * 0.17087277)))))))));
}

export interface Wood {
  /** Width of the hot, flat end of the nozzle, mm */ tip: number;
  /** Energy that decides how much slower wood darkens when it is cooler, kJ/mol */ energy: number;
  /** How well heat gets from the nozzle into the wood. Low: the surface lags behind the nozzle. 1/sqrt(s) */ grip: number;
  /** How fast heat spreads in the plastic, mm2/s */ spread: number;
  /** How much the second and later rows over the same spot still add, 0 to 1 */ repeat: number;
  /** Form of the darkening curve. Under 1: quick at first, then slow */ bend: number;
  /** Shade of a filled patch at 1.5 mm/s, 0 to 1 */ at15: number;
  /** Colour change at full dark, Delta E, and the two colours */ bare: Lab; dark: Lab; most: number;
  /** One side of the bed presses less, so it gets this much less heat */ tilt: number;
}
function makeWood(): Wood {
  const bare: Lab = [between(60, 80), between(4, 12), between(18, 30)], most = between(30, 65), way = [-between(0.75, 0.97), between(-0.1, 0.1), -between(0.1, 0.5)], l = Math.hypot(...way);
  return { tip: between(0.9, 1.5), energy: between(50, 120), grip: between(4, 20), spread: between(0.06, 0.12), repeat: between(0.4, 1), bend: between(0.6, 1.2), at15: between(0.35, 0.95), bare, most, dark: bare.map((v, i) => v + (way[i] / l) * most) as Lab, tilt: between(0, 0.15) };
}

/** Heat work of one pass at 300 °C, as seconds at full heat: warming up under the nozzle, then cooling down. `off` is the distance outside the nozzle's edge. */
function passTable(w: Wood): (seconds: number, off: number) => number {
  const T0 = 45, HOT = 300, OFFS = 8, STEP = 0.08, TIMES = 48, t0 = 0.004, grow = Math.log(1000) / (TIMES - 1), work: number[][] = [];
  const speed = (c: number) => Math.exp((-w.energy / GAS) * (1 / (c + KELVIN) - 1 / (HOT + KELVIN)));
  for (let o = 0; o < OFFS; o++) work.push(Array.from({ length: TIMES }, (_, n) => {
    const time = t0 * Math.exp(grow * n), far = (t: number) => (o ? erfc((o * STEP) / (2 * Math.sqrt(w.spread * t))) : 1);
    const warm = (t: number) => { const q = w.grip * Math.sqrt(t); return 1 - (q > 5 ? 1 / (q * Math.sqrt(Math.PI)) : Math.exp(q * q) * erfc(q)); };
    let sum = 0; const N = 40;
    for (let i = 0; i < N; i++) { const t = ((i + 0.5) / N) * time; sum += speed(T0 + (HOT - T0) * warm(t) * far(t)) * (time / N); }
    const end = warm(time);
    for (let i = 0; i < N; i++) { const a = time * (1 + ((i / N) ** 2) * 8), b = time * (1 + (((i + 1) / N) ** 2) * 8), t = (a + b) / 2; sum += speed(T0 + (HOT - T0) * end * far(t) * (2 / Math.PI) * Math.asin(Math.sqrt(time / t))) * (b - a); }
    return sum;
  }));
  return (seconds, off) => {
    const o = off / STEP, a = Math.floor(o); if (a >= OFFS - 1 || seconds <= 0) return 0;
    const at = (row: number[]) => { const x = Math.log(seconds / t0) / grow; if (x <= 0) return (row[0] * seconds) / t0; const i = Math.min(TIMES - 2, Math.floor(x)); return row[i] + (row[i + 1] - row[i]) * (x - i); };
    return at(work[a]) * (1 - o + a) + at(work[a + 1]) * (o - a);
  };
}

/** What the plate would really look like, shade 0 to 1. Rows are the level strokes; the short steps between rows do not count. */
function burnt(plan: Plan, like: Grid, w: Wood, pass: ReturnType<typeof passTable>, scale: number): Grid {
  const g = likeGrid(like), most = new Float32Array(g.data.length), R = w.tip / 2, FINE = 0.05, n = Math.ceil((g.w * g.cell) / FINE) + 1, rows = new Map<number, Float64Array>();
  for (const s of plan.runs.flat()) {
    if (Math.abs(s.y1 - s.y2) > 1e-6) continue;
    const key = Math.round(s.y1 * 1000); let row = rows.get(key); if (!row) rows.set(key, (row = new Float64Array(n + 1)));
    const a = Math.max(0, (Math.min(s.x1, s.x2) - g.x0) / FINE), b = Math.min(n, (Math.max(s.x1, s.x2) - g.x0) / FINE);
    for (let i = Math.floor(a); i < b; i++) row[i] += ((Math.min(b, i + 1) - Math.max(a, i)) * FINE) / s.speed;
  }
  for (const [key, row] of rows) {
    const sums = new Float64Array(n + 2); for (let i = 0; i <= n; i++) sums[i + 1] = sums[i] + row[i];
    const y = (key / 1000 - g.y0) / g.cell, reach = (R + 0.5) / g.cell;
    for (let j = Math.max(0, Math.ceil(y - reach)); j <= Math.min(g.h - 1, y + reach); j++) {
      const d = Math.abs(j - y) * g.cell, half = (d < R ? Math.max(0.15 * R, Math.sqrt(R * R - d * d)) : 0.5 * R) / FINE, off = Math.max(0, d - R);
      for (let i = 0; i < g.w; i++) {
        const x = (i * g.cell) / FINE, t = sums[Math.min(n + 1, Math.max(0, Math.round(x + half)))] - sums[Math.min(n + 1, Math.max(0, Math.round(x - half)))]; if (t <= 0) continue;
        const got = pass(t, off) * (1 - w.tilt * (i / g.w)), p = j * g.w + i; g.data[p] += got; if (got > most[p]) most[p] = got;
      }
    }
  }
  for (let p = 0; p < g.data.length; p++) { const heat = most[p] + w.repeat * (g.data[p] - most[p]); g.data[p] = heat > 0 ? 1 - Math.exp(-((heat * scale) ** w.bend)) : 0; }
  return g;
}

/** Scales the wood so a filled patch at 1.5 mm/s gets the shade it is meant to have. */
function scaleOf(w: Wood, pass: ReturnType<typeof passTable>): number {
  let sum = 0, top = 0;
  for (let r = -5; r <= 5; r++) { const d = Math.abs(r) * 0.4, R = w.tip / 2, t = (d < R ? 2 * Math.max(0.15 * R, Math.sqrt(R * R - d * d)) : R) / 1.5, got = pass(t, Math.max(0, d - R)); sum += got; top = Math.max(top, got); }
  return (-Math.log(1 - w.at15)) ** (1 / w.bend) / (top + w.repeat * (sum - top));
}

/** How far the plate is from the preview the tool showed (RMS, Delta E), and how well light and dark places agree (1 is perfect). */
function compare(want: Grid, darkest: number, p: Profile, got: Grid, w: Wood) {
  const m = Math.round(1 / want.cell); let sum = 0, n = 0, a = 0, b = 0, aa = 0, bb = 0, ab = 0;
  for (let j = m; j < want.h - m; j++) for (let i = m; i < want.w - m; i++) { const q = j * want.w + i, x = want.data[q] * darkest * p.maxDeltaE, y = got.data[q] * w.most; sum += (x - y) ** 2; n++; a += x; b += y; aa += x * x; bb += y * y; ab += x * y; }
  return { error: Math.sqrt(sum / n), match: (n * ab - a * b) / Math.sqrt((n * aa - a * a) * (n * bb - b * b)) };
}

const testPrint = readSliced(readFileSync(`${root}tests/fixtures/test-plate.gcode`, "utf8")), testPlan = planTestPlate(testPrint), plate = readSliced(readFileSync(`${root}tests/fixtures/plaque-70.gcode`, "utf8"));
const pictures = ["pearl", "dog"].map((name) => { const picture = readPicture(`${root}samples/${name}.jpg`), size = Math.min(45, (45 * picture.width) / picture.height); return { name, picture, size, first: burn(picture, plate, { size }) }; });
const list = Array.from({ length: COUNT }, (_, i) => {
  const w = makeWood(), pass = passTable(w), scale = scaleOf(w, pass), colour = (s: number) => labToRgb(w.bare.map((v, k) => v + (w.dark[k] - v) * Math.min(1, s)) as Lab);
  const pin = () => between(-3, 3), corners = [{ x: 90 + pin(), y: 80 + pin() }, { x: 930 + pin(), y: 130 + pin() }, { x: 900 + pin(), y: 470 + pin() }, { x: 60 + pin(), y: 440 + pin() }];
  const photo = fakePhoto(testPlan, testPrint.mask, centre(testPrint.mask), { colour, shades: burnt(testPlan, testPrint.mask, w, pass, scale) }, corners, { light: between(0, 0.25), noise: 6, dim: between(0.65, 1), lamp: [1, between(0.88, 1), between(0.75, 1.05)] });
  const reading = readTestPhoto(photo, corners.map((c) => ({ x: c.x + between(-2, 2), y: c.y + between(-2, 2) })));
  const before = pictures.map((p) => compare(p.first.want, p.first.plan.darkest, publishedProfile, burnt(p.first.plan, p.first.want, w, pass, scale), w));
  const base = { wood: i + 1, tipMm: round(w.tip, 2), energyKJPerMol: round(w.energy, 0), laterRowsCount: round(w.repeat, 2), shadeAt15mmPerS: round(w.at15, 2), mostDeltaE: round(w.most, 0), verdict: reading.verdict };
  const mean = (r: { error: number; match: number }[]) => ({ error: round(r.reduce((s, q) => s + q.error, 0) / r.length), match: round(r.reduce((s, q) => s + q.match, 0) / r.length, 3) });
  if (reading.verdict === "none") return { ...base, before: mean(before) };
  const learned = loadProfile(toProfile(reading, "made up", 300, 0.4));
  const after = pictures.map((p) => { const job = burn(p.picture, plate, { size: p.size }, { profile: learned }); return compare(job.want, job.plan.darkest, learned, burnt(job.plan, job.want, w, pass, scale), w); });
  if (process.env.SHOW) console.log(i + 1, JSON.stringify(base), mean(before), mean(after));
  return { ...base, before: mean(before), after: mean(after) };
});
const middle = (v: number[]) => { const s = [...v].sort((a, b) => a - b); return round(s.length % 2 ? s[s.length >> 1] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2); };
const done = list.flatMap((r) => ("after" in r && r.after ? [{ before: r.before, after: r.after }] : []));
const summary = {
  what: "Made-up woods and nozzles that behave differently from the heat model in the planner. Everything is computed. Nothing was printed or photographed.",
  error: "How far the finished picture is from the preview the tool showed, RMS Delta E over two pictures.",
  woods: list.length, turnedDown: list.length - done.length, better: `${done.filter((d) => d.after.error < d.before.error).length} of ${done.length}`,
  errorWithPublishedShades: middle(done.map((d) => d.before.error)), errorAfterOneTestPlate: middle(done.map((d) => d.after.error)),
  worstWithPublishedShades: round(Math.max(...done.map((d) => d.before.error))), worstAfterOneTestPlate: round(Math.max(...done.map((d) => d.after.error))),
  matchWithPublishedShades: middle(done.map((d) => d.before.match * 100)), matchAfterOneTestPlate: middle(done.map((d) => d.after.match * 100)), list,
};
writeFileSync(`${root}docs/evidence/woods.json`, `${JSON.stringify(summary, null, 1)}\n`);
console.log(JSON.stringify({ ...summary, list: undefined }, null, 1));
