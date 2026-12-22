import { describe, expect, it } from "vitest";
import { readSliced } from "../src/core/gcode";
import jsQR from "jsqr";
import { burn, burnSet, make, shine } from "../src/core/job";
import { publishedProfile } from "../src/core/heat";
import { QR_SQUARE, qrCode } from "../src/core/qr";
import { shadesFrom } from "../src/core/render";
import { pieces } from "../src/core/pieces";
import { plateStl } from "../src/core/plate";
import { strokesFromFile } from "../src/core/readback";
import { checkFile } from "../src/core/safety";
import { planShineTest, SHINE, SHINE_TEST } from "../src/core/shine";
import { writeBrushed } from "../src/core/block";
import type { Picture } from "../src/core/image";
import { card, fixture, flat } from "./util";

/** A black disc on white. */
const disc = (n = 100): Picture => {
  const data = new Uint8ClampedArray(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const v = Math.hypot(x - n / 2, y - n / 2) < n * 0.4 ? 0 : 255; data.set([v, v, v, 255], (y * n + x) * 4); }
  return { width: n, height: n, data };
};
const bad = (text: string, sliced: string) => checkFile(text, sliced).findings.filter((f) => !f.ok);

describe("shine on ordinary PLA", () => {
  const sliced = fixture("pla-plaque-70"), job = shine(disc(), sliced, { size: 50 });
  it("passes the same safety check", () => expect(bad(job.output, sliced)).toEqual([]));
  it("uses print heat, one speed and no filament", () => {
    const s = strokesFromFile(job.output);
    expect(s.temp).toBe(220);
    expect(new Set(job.plan.runs.flat().map((m) => m.speed))).toEqual(new Set([SHINE.speed]));
    expect(job.output.slice(job.output.indexOf("; brushing"), job.output.indexOf("; brushing done"))).not.toMatch(/ E-?[\d.]/);
  });
  it("polishes the disc and leaves the rest matt", () => {
    const m = job.plan.runs.flat(), size = (v: number[]) => Math.max(...v) - Math.min(...v);
    for (const v of [size(m.flatMap((q) => [q.x1, q.x2])), size(m.flatMap((q) => [q.y1, q.y2]))]) { expect(v).toBeGreaterThan(38); expect(v).toBeLessThan(39.8); }
  });
  it("covers the disc with rows 0.2 mm apart", () => {
    const area = job.plan.contactMm * SHINE.pitch;
    expect(area / (Math.PI * 19.6 ** 2)).toBeGreaterThan(0.93); expect(area / (Math.PI * 19.6 ** 2)).toBeLessThan(1.1);
  });
  it("keeps thin lines", () => {
    const n = 200, line: Picture = { width: n, height: n, data: new Uint8ClampedArray(n * n * 4).fill(255) };
    for (const w of [4, 5, 6, 8]) {
      line.data.fill(255); for (let y = 20; y < 180; y++) for (let x = 100; x < 100 + w; x++) line.data.set([0, 0, 0], (y * n + x) * 4);
      const ys = shine(line, sliced, { size: 50 }).plan.runs.flat().flatMap((m) => [m.y1, m.y2]);
      expect(Math.max(...ys) - Math.min(...ys), `${w / 4} mm wide`).toBeGreaterThan(38);
    }
  });
  it("refuses a blank picture and burning heat", () => {
    expect(() => shine(flat(255), sliced)).toThrow(/Nothing to polish/);
    expect(() => shine(disc(), sliced, {}, { temp: 300 })).toThrow(/200 and 260/);
  });
  it("makes the shine test", () => {
    const t = fixture("pla-test-plate"), p = readSliced(t), plan = planShineTest(p), out = writeBrushed(p, plan, "t");
    expect(plan.runs).toHaveLength(SHINE_TEST.speeds.length * SHINE_TEST.heights.length);
    expect(bad(out, t)).toEqual([]);
    expect(plan.brushSeconds / 60).toBeLessThan(6);
  });
});

describe("two pictures in one plate", () => {
  const sliced = fixture("pla-plaque-70"), left: Picture = disc(), right = disc();
  // Two discs side by side that overlap in the middle.
  for (const [pic, cx] of [[left, 38], [right, 62]] as const) for (let y = 0; y < 100; y++) for (let x = 0; x < 100; x++) { const v = Math.hypot(x - cx, y - 50) < 26 ? 0 : 255; pic.data.set([v, v, v, 255], (y * 100 + x) * 4); }
  const job = shine(left, sliced, { size: 56 }, {}, right), long = job.plan.runs.map((r) => r.filter((m) => Math.hypot(m.x2 - m.x1, m.y2 - m.y1) > 1.6));
  const across = (m: { x1: number; x2: number; y1: number; y2: number }) => Math.abs(m.x2 - m.x1) > Math.abs(m.y2 - m.y1);
  it("passes the safety check with one swap", () => { expect(bad(job.output, sliced)).toEqual([]); expect(job.output.match(/^T3 A0/gm)).toHaveLength(1); });
  it("gives each picture rows of its own direction, and finishes one before the other", () => {
    const kinds = long.filter((r) => r.length).map((r) => { const k = new Set(r.map(across)); expect(k.size).toBe(1); return r.every(across); });
    expect(kinds.lastIndexOf(true)).toBeLessThan(kinds.indexOf(false));
    const mid = (keep: boolean) => { const m = long.flat().filter((q) => across(q) === keep), w = m.map((q) => Math.hypot(q.x2 - q.x1, q.y2 - q.y1)); return m.reduce((s, q, i) => s + ((q.x1 + q.x2) / 2) * w[i], 0) / w.reduce((a, b) => a + b, 0); };
    expect(mid(false) - mid(true)).toBeGreaterThan(8);
  });
  it("is refused for a bed with several plates", () => expect(() => make([left], fixture("pla-tags-60-x6"), {}, { shine: true, second: right })).toThrow(/single plate/));
});

describe("QR codes in wood", () => {
  const sliced = fixture("coaster-90-ironed"), read = (text: string, square: number) => {
    const code = qrCode(text), job = burn(code.picture, sliced, { size: code.squares * square, mode: "line" }), s = strokesFromFile(job.output);
    const g = shadesFrom(Array.from({ length: s.count }, (_, i) => { const [x1, y1, x2, y2, speed] = s.data.subarray(i * 5, i * 5 + 5); return { x1, y1, x2, y2, speed }; }), job.want, s.temp, publishedProfile), px = new Uint8ClampedArray(g.w * g.h * 4);
    for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) px.set([...publishedProfile.colour(g.data[(g.h - 1 - y) * g.w + x]), 255], (y * g.w + x) * 4);
    return { said: jsQR(px, g.w, g.h)?.data, job };
  };
  it.each(["https://heatbrush.prashantthakur.dev", "WIFI:T:WPA;S:Cafe Maya;P:goodcoffee;;", "नमस्ते"])("reads back from the finished file: %s", (text) => {
    const { said, job } = read(text, QR_SQUARE); expect(said).toBe(text); expect(bad(job.output, sliced)).toEqual([]);
  });
  it("says when a text is empty or too long", () => { expect(() => qrCode(" ")).toThrow(/Write a link/); expect(() => qrCode("a".repeat(3000))).toThrow(/too long/); });
});

describe("several plates, one head swap", () => {
  const tags = fixture("tags-60-x6"), coasters = fixture("coasters-90-x4");
  it("finds every plate in reading order", () => {
    const p = pieces(readSliced(tags).mask);
    expect(p).toHaveLength(6);
    for (let i = 1; i < 6; i++) expect(p[i].y < p[i - 1].y - 5 || p[i].x > p[i - 1].x).toBe(true);
    expect(pieces(readSliced(coasters).mask)).toHaveLength(4);
    expect(pieces(readSliced(fixture("plaque-70")).mask)).toHaveLength(1);
  });
  it("burns a different picture on each and swaps once", () => {
    const j = burnSet([disc(), card(), disc()], tags, { size: 40 });
    expect(bad(j.output, tags)).toEqual([]);
    expect(j.output.match(/^T3 A0/gm)).toHaveLength(1);
    const on = pieces(j.print.mask).map((p) => j.plan.runs.filter((r) => Math.abs(r[0].x1 - p.x) < p.width / 2 && Math.abs(r[0].y1 - p.y) < p.height / 2).length > 0);
    expect(on).toEqual([true, true, true, false, false, false]);
  });
  it("puts one picture on all of them", () => {
    const j = burnSet([disc()], coasters, { size: 40 });
    expect(bad(j.output, coasters)).toEqual([]);
    const share = pieces(j.print.mask).map((p) => j.plan.runs.filter((r) => Math.hypot(r[0].x1 - p.x, r[0].y1 - p.y) < p.width / 2).length);
    expect(Math.min(...share)).toBeGreaterThan(0); expect(Math.max(...share) - Math.min(...share)).toBeLessThan(8);
  });
  it("refuses more names than plates", () => expect(() => burnSet(Array(7).fill(disc()), tags)).toThrow(/7 names for 6 plates/));
  it("makes a set of plates that fits the bed", () => {
    const n = (b: Uint8Array) => new DataView(b.buffer, b.byteOffset).getUint32(80, true);
    expect(n(plateStl("tag", 60, 3, 6))).toBe(6 * n(plateStl("tag", 60, 3)));
    expect(() => plateStl("coaster", 90, 3, 9)).toThrow();
  });
});
