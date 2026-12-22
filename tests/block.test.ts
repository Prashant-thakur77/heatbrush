import { describe, expect, it } from "vitest";
import { broken } from "../src/core/broken";
import { readSliced } from "../src/core/gcode";
import { burn, burnSet, shine } from "../src/core/job";
import { checkFile } from "../src/core/safety";
import { card, fixture } from "./util";

const step = (text: string) => { const l = text.split("\n"); return l.slice(l.indexOf("; HEATBRUSH BLOCK START"), l.indexOf("; HEATBRUSH BLOCK END") + 1); };
const failed = (text: string, sliced: string) => checkFile(text, sliced).findings.filter((f) => !f.ok).map((f) => f.id);

describe("what happens at the printer's screen", () => {
  const sliced = fixture("plaque-70"), out = burn(card(), sliced, { size: 50 }).output, lines = step(out);

  it("puts the print speed back to 100% before each run and every minute", () => {
    const minutes = lines.filter((l) => l.startsWith("M73 "));
    expect(minutes.length).toBeGreaterThan(20);
    lines.forEach((l, i) => { if (l.startsWith("M73 ")) expect(lines[i + 1]).toBe("M220 S100"); });
    const down = lines.findIndex((l) => /^G1 X.* Z3\.05 F1200$/.test(l));
    expect(lines.slice(down - 2, down)).toContain("M220 S100");
  });
  it("allows only 100% while the brush is on the wood", () => {
    expect(failed(out, sliced)).toEqual([]);
    const at = lines.findIndex((l) => l.startsWith("M73 ")) + 1;
    for (const bad of ["M220 S50", "M220 S100 B", "M220", "M220 S1000"]) {
      const l = [...lines]; l[at] = bad;
      expect(failed(out.replace(lines.join("\n"), l.join("\n")), sliced), bad).not.toEqual([]);
    }
  });
  it("counts the minutes down to nothing", () => {
    const left = lines.filter((l) => l.startsWith("M73 ")).map((l) => Number(/R(\d+)$/.exec(l)![1]));
    expect(left).toEqual([...left].sort((a, b) => b - a));
    expect(new Set(left).size).toBe(left.length);
    expect(left.at(-1)).toBeLessThanOrEqual(1);
  });
  it("does not send the print head back over the picture", () => {
    const after = lines.slice(lines.indexOf("; brushing done") + 1);
    expect(after.filter((l) => /^G[01] .*[XY]/.test(l))).toEqual([]);
  });
});

describe("three models on one bed", () => {
  const sliced = fixture("three-tags"), print = readSliced(sliced);
  const job = burnSet([card()], sliced, {}, { shine: true }), lines = step(job.output);
  it("knows all three by name", () => expect(new Set(print.objects.map((o) => o.name)).size).toBe(3));
  it("marks each part, so a cancelled one can be left alone", () => {
    const starts = lines.filter((l) => l.startsWith("EXCLUDE_OBJECT_START")), ends = lines.filter((l) => l.startsWith("EXCLUDE_OBJECT_END"));
    expect(starts.length).toBe(ends.length);
    expect(new Set(starts.map((l) => l.split("NAME=")[1]))).toEqual(new Set(print.objects.map((o) => o.name)));
    let open = false;
    for (const l of lines) {
      if (l.startsWith("EXCLUDE_OBJECT_START")) { expect(open).toBe(false); open = true; }
      if (l.startsWith("EXCLUDE_OBJECT_END")) { expect(open).toBe(true); open = false; }
    }
  });
  it("passes the safety check", () => expect(failed(job.output, sliced)).toEqual([]));
});

describe("other heads", () => {
  it("are switched off before the brush heats up", () => {
    const sliced = fixture("plaque-70"), print = readSliced(sliced);
    const warm = { ...print, heats: [220, 215, 0, 0] };
    const lines = step(burn(card(), warm, { size: 30 }).output);
    const off = lines.indexOf(`M104 S0 T${print.tool === 0 ? 1 : 0}`), hot = lines.findIndex((l) => /^M104 S300 T3/.test(l));
    expect(off).toBeGreaterThan(0);
    expect(off).toBeLessThan(hot);
  });
});

describe("broken files", () => {
  it("cover shine as well as burning", () => {
    const sliced = fixture("pla-plaque-70"), good = shine(card(), sliced, { size: 40 }).output;
    expect(broken(good).length).toBe(38);
    for (const b of broken(good)) expect(failed(b.text, sliced), b.name).not.toEqual([]);
  });
});
