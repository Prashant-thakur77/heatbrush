import { describe, expect, it } from "vitest";
import { readSliced, words } from "../src/core/gcode";
import { centre } from "../src/core/job";
import { fixture } from "./util";

const area = (name: string) => readSliced(fixture(name)).mask.data.reduce((a, b) => a + b, 0) * 0.04;

describe("reading stock U1 files", () => {
  it("finds the top face at the right height, size and place", () => {
    const p = readSliced(fixture("plaque-70"));
    expect(p.topZ).toBe(3.05);
    expect(p.tool).toBe(0);
    expect(p.nozzleTemp).toBe(220);
    expect(p.filament).toMatch(/PLA Wood/);
    expect(p.warnings).toEqual([]);
    const c = centre(p.mask);
    expect(c.width).toBeCloseTo(70, 0);
    expect(c.height).toBeCloseTo(70, 0);
  });
  it("gets the area right to 1% on every shape", () => {
    expect(area("coaster-90-ironed") / (Math.PI * 45 ** 2)).toBeCloseTo(1, 2);
    expect(Math.abs(area("tag-60") / (60 * 30 - (4 - Math.PI) * 6.6 ** 2) - 1)).toBeLessThan(0.01);
    expect(Math.abs(area("two-heights") / (35 * 35) - 1)).toBeLessThan(0.01);
  });
  it("reads arcs", () => expect(area("heart-80-arcs")).toBeGreaterThan(3480));
  it("uses only the highest face of a stepped part", () => expect(readSliced(fixture("two-heights")).topZ).toBe(8.05));
  it("puts the brush right after the last printed line and before the end code", () => {
    const p = readSliced(fixture("plaque-70"));
    expect(p.lines[p.insertAt]).toBe(";TYPE:Custom");
    expect(p.lines.slice(p.insertAt).some((l) => l === "PRINT_END")).toBe(true);
    expect(p.lines.slice(p.insertAt).some((l) => /^G1 .*E\d/.test(l))).toBe(false);
  });
  it("handles Windows line ends", () => expect(readSliced(fixture("tag-60").replace(/\n/g, "\r\n")).topZ).toBe(3.05));
  it("splits words", () => expect(words("G1 X1.5 Y-.2 F600 ; E9")).toEqual({ G: 1, X: 1.5, Y: -0.2, F: 600 }));
});

describe("files it refuses", () => {
  const plate = fixture("tag-60");
  const cases: [string, string, RegExp][] = [
    ["another printer", plate.replace(/Snapmaker U1/g, "Other Printer"), /not a Snapmaker U1 file/],
    ["objects one by one", plate.replace("; print_sequence = by layer", "; print_sequence = by object"), /By layer/],
    ["no end sequence", plate.replace(/^PRINT_END$/m, ""), /No end sequence/],
    ["head 4 in use", plate.replace(/^T0$/gm, "T3"), /already uses head 4/],
    ["empty text", "", /not a Snapmaker U1 file/],
    ["printing after the end code starts", plate.replace(/^PRINT_END$/m, "G1 X10 Y10 E1\nPRINT_END"), /does not look like a stock U1 file/],
  ];
  it.each(cases)("%s", (_, text, message) => expect(() => readSliced(text)).toThrow(message));
  it("warns when the filament is not wood", () => {
    const p = readSliced(plate.replace(/Snapmaker PLA Wood @U1 0.4 nozzle/g, "Generic PLA"));
    expect(p.warnings[0]).toMatch(/will not burn dark like wood-filled PLA/);
  });
});
