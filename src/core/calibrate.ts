import { deltaE, labToRgb, rgbToLab, toLinear, type Lab, type RGB } from "./colour";
import { overlapGain, rate, type Profile } from "./heat";
import type { Picture } from "./image";
import { TEST_PLATE as T, patchCentre } from "./testplate";

export interface Point { x: number; y: number }
export interface PatchReading { speed: number; deltaE: number; rgb: RGB; spread: number }
export type Verdict = "shades" | "two-tone" | "none";

export interface SavedProfile {
  kind: "heatbrush-profile";
  name: string;
  temp: number;
  pitch: number;
  /** Best brush height found on the test plate, mm */
  trim?: number;
  bare: RGB;
  points: { speed: number; deltaE: number; rgb: RGB }[];
}

export interface Reading { bare: RGB; patches: PatchReading[]; distinct: number; verdict: Verdict; warnings: string[]; flipped: boolean }

/** Bare wood PLA in the published data; used only for its brightness */
const BARE: RGB = [194, 167, 125];

/** Colours at least this far apart count as different shades. */
export const STEP = 3;

/** Maps plate millimetres (from its middle) to photo pixels, from its four corners: top left, top right, bottom right, bottom left. */
export function plateToPhoto(corners: Point[]): (x: number, y: number) => Point {
  const w = T.width / 2, h = T.height / 2;
  const from = [[-w, h], [w, h], [w, -h], [-w, -h]];
  const m: number[][] = [];
  corners.forEach((c, i) => {
    const [x, y] = from[i];
    m.push([x, y, 1, 0, 0, 0, -c.x * x, -c.x * y, c.x], [0, 0, 0, x, y, 1, -c.y * x, -c.y * y, c.y]);
  });
  for (let i = 0; i < 8; i++) {
    let best = i;
    for (let r = i + 1; r < 8; r++) if (Math.abs(m[r][i]) > Math.abs(m[best][i])) best = r;
    [m[i], m[best]] = [m[best], m[i]];
    if (Math.abs(m[i][i]) < 1e-9) throw new Error("The corner pins are on top of each other. Put one on each corner of the plate.");
    for (let r = 0; r < 8; r++) if (r !== i) { const f = m[r][i] / m[i][i]; for (let k = i; k < 9; k++) m[r][k] -= f * m[i][k]; }
  }
  const p = m.map((row, i) => row[8] / row[i]);
  return (x, y) => { const d = p[6] * x + p[7] * y + 1; return { x: (p[0] * x + p[1] * y + p[2]) / d, y: (p[3] * x + p[4] * y + p[5]) / d }; };
}

/** Reads the seven patches from a photo. Each one is compared with the bare wood right above and below it, so uneven light matters less. */
export function readTestPhoto(photo: Picture, corners: Point[]): Reading {
  const area = corners.reduce((s, c, i) => { const n = corners[(i + 1) % 4]; return s + c.x * n.y - n.x * c.y; }, 0) / 2;
  if (area < 0) throw new Error("The corner pins are crossed. Go round the plate: top left, top right, bottom right, bottom left.");
  if (area < 20000) throw new Error("The plate is too small in this photo. Move closer so it fills the picture.");
  const upright = read(photo, plateToPhoto(corners));
  const turned = read(photo, plateToPhoto([corners[2], corners[3], corners[0], corners[1]]));
  const slope = (r: { patches: PatchReading[] }) => r.patches[0].deltaE + r.patches[1].deltaE - r.patches[5].deltaE - r.patches[6].deltaE;
  const flipped = slope(turned) > slope(upright);
  const { bare, patches, seen } = flipped ? turned : upright;

  const warnings: string[] = [];
  patches.forEach((p, i) => { if (p.spread > 12) warnings.push(`Patch ${i + 1} (${p.speed} mm/s) is uneven. Check for glare or marks.`); });
  if (rgbToLab(seen)[0] < 40) warnings.push("The photo is dark. Take it again in daylight.");
  let distinct = 1, last = patches[patches.length - 1].deltaE;
  for (let i = patches.length - 2; i >= 0; i--) if (patches[i].deltaE >= last + STEP) { distinct++; last = patches[i].deltaE; }
  for (let i = 0; i < patches.length - 1; i++) if (patches[i].deltaE < patches[i + 1].deltaE - STEP) warnings.push(`${patches[i].speed} mm/s came out lighter than ${patches[i + 1].speed} mm/s. It should be darker.`);
  const verdict: Verdict = distinct >= 4 ? "shades" : distinct >= 2 && patches[0].deltaE >= 8 ? "two-tone" : "none";
  return { bare, patches, distinct, verdict, warnings, flipped };
}

function read(photo: Picture, map: (x: number, y: number) => Point): { bare: RGB; seen: RGB; patches: PatchReading[] } {
  const patch = (cx: number, cy: number, w: number, h: number) => {
    const px: Lab[] = [];
    for (let v = -5; v <= 5; v++) for (let u = -5; u <= 5; u++) {
      const p = map(cx + (u / 10) * w, cy + (v / 10) * h);
      const X = Math.round(p.x), Y = Math.round(p.y);
      if (X < 0 || Y < 0 || X >= photo.width || Y >= photo.height) throw new Error("Part of the plate is outside the photo.");
      const o = (Y * photo.width + X) * 4;
      px.push(rgbToLab([photo.data[o], photo.data[o + 1], photo.data[o + 2]]));
    }
    const mid = (k: number) => px.map((q) => q[k]).sort((a, b) => a - b)[px.length >> 1];
    const lab: Lab = [mid(0), mid(1), mid(2)];
    const L = px.map((q) => q[0]).sort((a, b) => a - b);
    return { lab, spread: L[Math.floor(L.length * 0.9)] - L[Math.floor(L.length * 0.1)] };
  };
  const near = T.speeds.map((_, i) => { const c = patchCentre(i); const a = patch(c.x, c.y + 6.5, 6, 1.2).lab, b = patch(c.x, c.y - 6.5, 6, 1.2).lab; return a.map((v, k) => (v + b[k]) / 2) as Lab; });
  const bareLab = [0, 1, 2].map((k) => near.map((n) => n[k]).sort((a, b) => a - b)[near.length >> 1]) as Lab;
  // A dim photo makes every difference look smaller, so bare wood is set to one standard brightness.
  const seen = labToRgb(bareLab);
  const lum = (c: RGB) => 0.2126 * toLinear(c[0]) + 0.7152 * toLinear(c[1]) + 0.0722 * toLinear(c[2]);
  const lift = lum(BARE) / Math.max(1e-4, lum(seen));
  const bare = seen.map((v) => fromLin(toLinear(v) * lift)) as RGB;
  const patches = T.speeds.map((speed, i) => {
    const c = patchCentre(i);
    const got = patch(c.x, c.y, 4, 4);
    // Scale out the local light: same factor that turns the wood beside it into average bare wood.
    const local = labToRgb(near[i]), raw = labToRgb(got.lab);
    const rgb = raw.map((v, k) => fromLin((toLinear(v) * toLinear(bare[k])) / Math.max(1e-4, toLinear(local[k])))) as RGB;
    return { speed, deltaE: deltaE(rgbToLab(rgb), rgbToLab(bare)), rgb, spread: got.spread };
  });
  return { bare, patches, seen };
}

const fromLin = (c: number) => { c = Math.min(1, Math.max(0, c)); return Math.round(255 * (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055)); };

export function toProfile(r: Reading, name: string, temp: number, pitch: number, trim = 0): SavedProfile {
  return { kind: "heatbrush-profile", name, temp, pitch, trim, bare: r.bare, points: r.patches.map(({ speed, deltaE: d, rgb }) => ({ speed, deltaE: Math.round(d * 10) / 10, rgb })) };
}

/** Turns a saved profile into the curve the planner uses. */
export function loadProfile(p: SavedProfile): Profile {
  if (p?.kind !== "heatbrush-profile" || !Array.isArray(p.points) || p.points.length < 3) throw new Error("This is not a HeatBrush profile.");
  const k = rate(p.temp) * overlapGain(p.pitch);
  const pts = p.points.map((q) => ({ x: Math.log(k / q.speed), d: q.deltaE, rgb: q.rgb })).sort((a, b) => a.x - b.x);
  // Shades may only go one way. Neighbours that are out of order are averaged.
  const blocks = pts.map((q) => ({ sum: q.d, n: 1 }));
  for (let i = 1; i < blocks.length; ) {
    if (blocks[i].sum / blocks[i].n < blocks[i - 1].sum / blocks[i - 1].n) { blocks[i - 1].sum += blocks[i].sum; blocks[i - 1].n += blocks[i].n; blocks.splice(i, 1); if (i > 1) i--; } else i++;
  }
  const d = blocks.flatMap((b) => Array<number>(b.n).fill(b.sum / b.n));
  const max = d[d.length - 1];
  if (!(max > STEP)) throw new Error("This profile shows no change in colour, so it cannot be used.");
  for (let i = 0; i < d.length; i++) d[i] = d[i] / max + i * 1e-6;
  const n = pts.length;
  const shade = (dose: number) => {
    if (dose <= 0) return 0;
    const x = Math.log(dose);
    if (x <= pts[0].x) return d[0] * Math.exp(x - pts[0].x);
    if (x >= pts[n - 1].x) return 1;
    let i = 1;
    while (pts[i].x < x) i++;
    return d[i - 1] + ((d[i] - d[i - 1]) * (x - pts[i - 1].x)) / (pts[i].x - pts[i - 1].x);
  };
  const labs = [{ s: 0, lab: rgbToLab(p.bare) }, ...pts.map((q, i) => ({ s: Math.min(1, d[i]), lab: rgbToLab(q.rgb) }))];
  return {
    name: p.name, measured: true, maxDeltaE: max, shade,
    dose: (s) => {
      if (s <= 0) return 0;
      let lo = -12, hi = pts[n - 1].x;
      for (let i = 0; i < 50; i++) { const mid = (lo + hi) / 2; if (shade(Math.exp(mid)) < s) lo = mid; else hi = mid; }
      return Math.exp(hi);
    },
    colour: (s) => {
      let i = 1;
      while (i < labs.length - 1 && labs[i].s < s) i++;
      const a = labs[i - 1], b = labs[i];
      const t = Math.min(1, Math.max(0, (s - a.s) / Math.max(1e-6, b.s - a.s)));
      return labToRgb(a.lab.map((v, q) => v + (b.lab[q] - v) * t) as Lab);
    },
  };
}
