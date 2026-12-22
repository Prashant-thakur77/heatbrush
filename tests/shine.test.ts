import { describe, expect, it } from "vitest";
import { readSliced } from "../src/core/gcode";
import { burnSet, shine } from "../src/core/job";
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
