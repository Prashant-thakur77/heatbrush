import { likeGrid, type Grid } from "../core/grid";
import { addDose } from "../core/render";
import { CONTACT, rate, type Profile } from "../core/heat";
import type { Stroke } from "../core/plan";
import type { WrittenStrokes } from "../core/readback";
import type { RGB } from "../core/colour";
import { woodGrain } from "../core/grain";
import { coverFrom, paintGloss, PASS, secondFrom, type Light } from "../core/gloss";

const STEPS = 512;

/** Draws a wooden plate and the shades burned into it. */
export class Board {
  readonly dose: Grid;
  private image: ImageData;
  private buffer: HTMLCanvasElement;
  private grain: Float32Array;
  private table = new Uint8ClampedArray((STEPS + 1) * 3);
  private doseTop = 1.05;
  /** The picture in hand shows the burned shades, so a small change needs a small repaint */
  private fresh = false;
  private share = 1;
  private cover?: Float32Array;
  private otherCover?: Float32Array;
  /** Rows of a second picture on the same plate, front to back */
  other?: Grid;
  /** Ordinary PLA in this colour, with polished parts, instead of wood */
  gloss?: { base: RGB; light: Light };

  constructor(readonly canvas: HTMLCanvasElement, private mask: Grid, private profile: Profile, grain?: Float32Array) {
    this.dose = likeGrid(mask);
    this.buffer = document.createElement("canvas");
    this.buffer.width = mask.w;
    this.buffer.height = mask.h;
    this.image = new ImageData(mask.w, mask.h);
    this.grain = grain ?? woodGrain(mask);
    this.setProfile(profile);
  }

  /** Moves the lamp over a polished plate */
  shineOn(light: Light): void { if (!this.gloss) return; this.gloss.light = light; if (this.cover) { paintGloss(this.image.data, this.mask, this.cover, this.gloss.base, light, 0, this.mask.h - 1, this.otherCover); this.show(); } }

  setProfile(p: Profile): void {
    this.profile = p; this.fresh = false;
    for (let i = 0; i <= STEPS; i++) this.table.set(this.profile.colour(this.profile.shade((i / STEPS) * this.doseTop)) as RGB, i * 3);
  }

  /** Shows the plate as if only this part of the heat had counted, 0 to 1 */
  heatCounts(share: number): void { if (share !== this.share) { this.share = share; this.fresh = false; } }

  clear(): void { this.dose.data.fill(0); this.other?.data.fill(0); this.fresh = false; this.cover = this.otherCover = undefined; }

  /** Draws the burned shades, or the wanted ones. A band in millimetres redraws only the rows that changed. */
  paint(shades?: { grid: Grid; scale: number }, band?: [number, number]): void {
    const { w, h, data: m, y0, cell } = this.mask, part = band && this.fresh && !shades;
    const from = part ? Math.max(0, Math.floor((band[0] - y0) / cell)) : 0, to = part ? Math.min(h - 1, Math.ceil((band[1] - y0) / cell)) : h - 1;
    const px = this.image.data, toStep = (this.share / this.doseTop) * STEPS;
    if (this.gloss && !shades) {
      if (to < from) return;
      if (part && this.cover) this.cover.set(coverFrom(this.dose.data.subarray(from * w, (to + 1) * w)), from * w); else this.cover = coverFrom(this.dose.data);
      if (this.other) { if (part && this.otherCover) this.otherCover.set(coverFrom(this.other.data.subarray(from * w, (to + 1) * w)), from * w); else this.otherCover = coverFrom(this.other.data); }
      paintGloss(px, this.mask, this.cover, this.gloss.base, this.gloss.light, from, to, this.otherCover);
      this.fresh = true; this.show(from, to); return;
    }
    for (let j = from; j <= to; j++) for (let i = 0; i < w; i++) {
      const n = j * w + i, o = ((h - 1 - j) * w + i) * 4;
      if (!m[n]) { px[o + 3] = 0; continue; }
      let r: number, g: number, b: number;
      if (shades) {
        [r, g, b] = this.profile.colour(sampleAt(shades.grid, this.mask.x0 + i * this.mask.cell, this.mask.y0 + j * this.mask.cell) * shades.scale);
      } else {
        const t = Math.min(STEPS, Math.round(this.dose.data[n] * toStep)) * 3;
        r = this.table[t]; g = this.table[t + 1]; b = this.table[t + 2];
      }
      const k = this.grain[n];
      px[o] = r * k; px[o + 1] = g * k; px[o + 2] = b * k; px[o + 3] = 255;
    }
    this.fresh = !shades;
    this.show(from, to);
  }

  private show(from = 0, to = this.mask.h - 1): void {
    const { w, h } = this.mask;
    if (to >= from) this.buffer.getContext("2d")!.putImageData(this.image, 0, 0, 0, h - 1 - to, w, to - from + 1);
    const c = this.canvas.getContext("2d")!;
    c.clearRect(0, 0, this.canvas.width, this.canvas.height);
    c.imageSmoothingEnabled = true;
    c.imageSmoothingQuality = "high";
    const { s, ox, oy } = this.fit();
    c.drawImage(this.buffer, ox, oy, w * s, h * s);
  }

  /** Shows how fast the nozzle moves: dark where it is slow. */
  speeds(s: WrittenStrokes, count: number): void {
    const { w, h, cell, x0, y0, data: m } = this.mask, px = this.image.data;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const o = ((h - 1 - j) * w + i) * 4; px[o] = 255; px[o + 1] = 250; px[o + 2] = 242; px[o + 3] = m[j * w + i] ? 255 : 0; }
    for (let n = 0; n < count; n++) {
      const [x1, y1, x2, y2, v] = s.data.subarray(n * 5, n * 5 + 5);
      const [r, g, b] = speedColour(v), steps = Math.max(1, Math.ceil(Math.hypot(x2 - x1, y2 - y1) / cell));
      for (let k = 0; k <= steps; k++) {
        const i = Math.round((x1 + ((x2 - x1) * k) / steps - x0) / cell), j = Math.round((y1 + ((y2 - y1) * k) / steps - y0) / cell);
        for (const q of [j, j + 1]) if (i >= 0 && q >= 0 && i < w && q < h && m[q * w + i]) { const o = ((h - 1 - q) * w + i) * 4; px[o] = r; px[o + 1] = g; px[o + 2] = b; }
      }
    }
    this.fresh = false;
    this.show();
  }

  /** Canvas pixels per cell, and the offset of the plate */
  private fit() {
    const s = Math.min(this.canvas.width / this.mask.w, this.canvas.height / this.mask.h);
    return { s, ox: (this.canvas.width - this.mask.w * s) / 2, oy: (this.canvas.height - this.mask.h * s) / 2 };
  }

  toBed(px: number, py: number): { x: number; y: number } {
    const { s, ox, oy } = this.fit();
    return { x: this.mask.x0 + ((px - ox) / s - 0.5) * this.mask.cell, y: this.mask.y0 + (this.mask.h - 0.5 - (py - oy) / s) * this.mask.cell };
  }

  /** Whether this point is on the plate */
  has(x: number, y: number): boolean { return sampleAt(this.mask, x, y) > 0; }

  toCanvas(x: number, y: number): { px: number; py: number } {
    const { s, ox, oy } = this.fit();
    return { px: ox + ((x - this.mask.x0) / this.mask.cell + 0.5) * s, py: oy + (this.mask.h - 0.5 - (y - this.mask.y0) / this.mask.cell) * s };
  }

  /** The hot nozzle, drawn at its real width */
  nozzle(x: number, y: number): void {
    const c = this.canvas.getContext("2d")!;
    const { px, py } = this.toCanvas(x, y);
    const r = ((CONTACT / 2) / this.mask.cell) * this.fit().s;
    const glow = c.createRadialGradient(px, py, r * 0.4, px, py, r * 5);
    glow.addColorStop(0, "rgba(255,150,40,.85)");
    glow.addColorStop(0.25, "rgba(255,96,20,.4)");
    glow.addColorStop(1, "rgba(255,80,10,0)");
    c.fillStyle = glow;
    c.beginPath(); c.arc(px, py, r * 5, 0, 7); c.fill();
    c.fillStyle = "#fff3d6";
    c.beginPath(); c.arc(px, py, r, 0, 7); c.fill();
  }

  /** Holds the nozzle still for some seconds */
  hold(x: number, y: number, seconds: number, temp: number): void {
    const R = CONTACT / 2, g = this.dose, add = (seconds * rate(temp)) / CONTACT;
    for (let j = Math.max(0, Math.ceil((y - R - g.y0) / g.cell)); j <= Math.min(g.h - 1, (y + R - g.y0) / g.cell); j++)
      for (let i = Math.max(0, Math.ceil((x - R - g.x0) / g.cell)); i <= Math.min(g.w - 1, (x + R - g.x0) / g.cell); i++)
        if (Math.hypot(g.x0 + i * g.cell - x, g.y0 + j * g.cell - y) <= R) g.data[j * g.w + i] += add;
  }
}

/** Slow is dark, fast is pale, on a log scale from 1 to 40 mm/s. */
export function speedColour(v: number): RGB {
  const t = Math.min(1, Math.max(0, Math.log(v) / Math.log(40)));
  const stops: RGB[] = [[44, 12, 54], [194, 52, 28], [255, 181, 46], [255, 240, 220]];
  const i = Math.min(2, Math.floor(t * 3)), f = t * 3 - i;
  return stops[i].map((c, k) => c + (stops[i + 1][k] - c) * f) as RGB;
}

const sampleAt = (g: Grid, x: number, y: number) => {
  const i = Math.round((x - g.x0) / g.cell), j = Math.round((y - g.y0) / g.cell);
  return i < 0 || j < 0 || i >= g.w || j >= g.h ? 0 : g.data[j * g.w + i];
};

/** Plays the brush moves back in order. Keeps snapshots so the slider can go both ways. */
export class Playback {
  private at = 0;
  private keep = new Map<number, [Float32Array, Float32Array | undefined]>();
  /** Where the second picture of a two-in-one plate starts */
  private turn = Infinity;
  private ends: Float64Array;
  private band: [number, number] = [-Infinity, Infinity];
  readonly seconds: number;

  constructor(private board: Board, private s: WrittenStrokes, two = false) {
    this.ends = new Float64Array(s.count);
    let t = 0;
    for (let i = 0; i < s.count; i++) { const [x1, y1, x2, y2, v] = this.row(i); t += Math.hypot(x2 - x1, y2 - y1) / v; this.ends[i] = t; }
    this.seconds = t;
    if (two) { board.other = likeGrid(board.dose); this.turn = secondFrom(s); }
    board.clear();
  }
  /** Strokes played so far */
  get done(): number { return this.at; }
  private row(i: number) { return this.s.data.subarray(i * 5, i * 5 + 5); }

  /** Moves to a point in time, 0 to 1, and returns where the nozzle is. */
  seek(part: number): { x: number; y: number; speed: number } {
    const goal = part >= 1 ? this.s.count : this.find(part * this.seconds);
    if (goal < this.at) {
      this.band = [-Infinity, Infinity];
      let from = 0;
      for (const k of this.keep.keys()) if (k <= goal && k > from) from = k;
      if (from) { const [a, b] = this.keep.get(from)!; this.board.dose.data.set(a); if (b) this.board.other?.data.set(b); } else this.board.clear();
      this.at = from;
    }
    const every = Math.ceil(this.s.count / 16);
    while (this.at < goal) {
      let stop = Math.min(goal, (Math.floor(this.at / every) + 1) * every);
      if (this.at < this.turn) stop = Math.min(stop, this.turn);
      addDose(this.at < this.turn ? this.board.dose : this.board.other!, this.range(this.at, stop), this.board.gloss ? 300 : this.s.temp);
      for (let i = this.at; i < stop; i++) { const s = this.row(i); this.band[0] = Math.min(this.band[0], s[1] - CONTACT, s[3] - CONTACT); this.band[1] = Math.max(this.band[1], s[1] + CONTACT, s[3] + CONTACT); }
      this.at = stop;
      if (stop % every === 0 && !this.keep.has(stop)) this.keep.set(stop, [this.board.dose.data.slice(), this.board.other?.data.slice()]);
    }
    const r = this.row(Math.max(0, goal - 1));
    return { x: r[2], y: r[3], speed: r[4] };
  }
  /** Shows the plate as it is now, redrawing only what changed since the last time. */
  paint(): void { this.board.paint(undefined, this.band); this.band = [Infinity, -Infinity]; }
  private find(t: number): number { let lo = 0, hi = this.s.count; while (lo < hi) { const m = (lo + hi) >> 1; if (this.ends[m] <= t) lo = m + 1; else hi = m; } return lo; }
  private *range(a: number, b: number): Generator<Stroke> { for (let i = a; i < b; i++) { const [x1, y1, x2, y2, speed] = this.row(i); yield { x1, y1, x2, y2, speed: this.board.gloss ? PASS : speed }; } }
}
