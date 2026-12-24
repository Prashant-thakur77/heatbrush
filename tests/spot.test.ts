import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { askSpot, lineOf } from "../src/core/spot";
import { printRecord } from "../src/core/record";
import { strokesFromFile } from "../src/core/readback";
import { publishedProfile as P } from "../src/core/heat";
import { addDose } from "../src/core/render";
import { likeGrid } from "../src/core/grid";
import { burn, shine } from "../src/core/job";
import { checkFile } from "../src/core/safety";
import { card, fixture } from "./util";

const sliced = fixture("plaque-70"), job = burn(card(), sliced, { size: 40 }), s = strokesFromFile(job.output), lines = job.output.split("\n");
const strokes = Array.from({ length: s.count }, (_, i) => { const [x1, y1, x2, y2, speed] = s.data.subarray(i * 5, i * 5 + 5); return { x1, y1, x2, y2, speed }; });
const c = { x: job.want.x0 + (job.want.w * job.want.cell) / 2, y: job.want.y0 + (job.want.h * job.want.cell) / 2 };

describe("asking a spot", () => {
  it("knows on which line of the file each stroke stands", () => {
    expect(s.lines.length).toBe(s.count);
    for (let i = 0; i < s.count; i += 97) {
      const l = lines[s.lines[i] - 1];
      expect(l).toMatch(/^G1 /);
      const x = / X([\d.]+)/.exec(l), y = / Y([\d.]+)/.exec(l);
      if (x) expect(Number(x[1])).toBeCloseTo(strokes[i].x2, 2);
      if (y) expect(Number(y[1])).toBeCloseTo(strokes[i].y2, 2);
      expect(lineOf(job.output, s.lines[i])).toBe(l);
    }
  });

  it("gives the shade the preview shows, at every spot tried", () => {
    const dose = likeGrid(job.print.mask); addDose(dose, strokes, s.temp);
    let seen = 0;
    for (let j = 5; j < dose.h; j += 23) for (let i = 5; i < dose.w; i += 23) {
      const got = askSpot(s, dose.x0 + i * dose.cell, dose.y0 + j * dose.cell, P), want = P.shade(dose.data[j * dose.w + i]);
      if (!got) { expect(want).toBe(0); continue; }
      seen++;
      expect(got.shade).toBeCloseTo(want, 3);
      expect(got.beside).toBeGreaterThanOrEqual(0); expect(got.beside).toBeLessThan(1);
      expect(P.shade(1 / got.like)).toBeCloseTo(got.shade, 6);
    }
    expect(seen).toBeGreaterThan(30);
  });

  it("counts the rows that reach a spot: the tip is 1.3 mm wide and rows are 0.4 mm apart", () => {
    const got = askSpot(s, c.x, c.y, P)!;
    expect(got.rows).toBeGreaterThanOrEqual(3); expect(got.rows).toBeLessThanOrEqual(4);
    expect(got.beside).toBeGreaterThan(0.4);
  });

  it("says nothing about bare plastic", () => expect(askSpot(s, job.print.mask.x0 + 0.2, job.print.mask.y0 + 0.2, P)).toBeUndefined());
});

describe("print record", () => {
  const row = (text: string, name: string) => text.split("\n").find((l) => l.startsWith(name))!.slice(11);

  it("tells what was added, from the file alone", async () => {
    const r = await printRecord("plaque.gcode", job.output, s, checkFile(job.output, sliced));
    expect(row(r, "SHA-256")).toBe(createHash("sha256").update(job.output).digest("hex"));
    const [, a, z, all] = /^lines ([\d,]+) to ([\d,]+) of ([\d,]+)/.exec(row(r, "Added"))!.map((n) => Number(n.replace(/,/g, "")));
    expect(lines[a - 1]).toMatch(/BLOCK START/); expect(lines[z - 1]).toMatch(/BLOCK END/); expect(all).toBe(lines.length);
    expect(lines.length - (z - a + 1)).toBe(sliced.split("\n").length);
    expect(row(r, "The rest")).toMatch(/as the slicer wrote it/);
    expect(row(r, "Brush")).toBe("head 4, empty, 300 °C, 0 mm from the top face");
    expect(row(r, "Rows")).toMatch(/^0\.4 mm apart, 1\.5 to \d+(\.\d+)? mm\/s$/);
    expect(row(r, "Shades")).toMatch(/published lab data/);
    expect(row(r, "Checks")).toBe("15 of 15 passed");
  });

  it("does not claim more than it knows", async () => {
    const alone = await printRecord("a.gcode", job.output, s, checkFile(job.output));
    expect(row(alone, "The rest")).toBe("not compared with the sliced file"); expect(row(alone, "Checks")).toBe("14 of 14 passed");
    const hurt = job.output.replace("M109 S300 T3 A0", "M109 S320 T3 A0"), bad = await printRecord("b.gcode", hurt, strokesFromFile(hurt), checkFile(hurt, sliced));
    expect(row(bad, "Checks")).toMatch(/do not print this file$/);
    const glossy = shine(card(), fixture("plaque-70"), { size: 30 }), g = await printRecord("c.gcode", glossy.output, strokesFromFile(glossy.output), checkFile(glossy.output, sliced));
    expect(row(g, "Shine")).toMatch(/not known before a print/); expect(g).not.toMatch(/Shades/);
  });
});
