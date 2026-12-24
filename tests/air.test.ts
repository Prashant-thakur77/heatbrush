import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { AIR_GAP, checkRehearsal, rehearse } from "../src/core/air";
import { VERSION } from "../src/core/job";
import { readSliced } from "../src/core/gcode";
import { checkFile } from "../src/core/safety";
import { planShineTest } from "../src/core/shine";
import { fixture } from "./util";

const read = (f: string) => readFileSync(fileURLToPath(new URL(`../${f}`, import.meta.url)), "utf8");

describe("the rehearsal: head 4 cold and in the air", () => {
  const sliced = fixture("pla-test-plate"), file = read("samples/rehearsal/rehearsal.gcode"), block = file.slice(file.indexOf("; HEATBRUSH BLOCK START"), file.indexOf("; HEATBRUSH BLOCK END"));
  it("passes its own check", () => expect(checkRehearsal(file, sliced)).toEqual([]));
  it("never heats head 4 and never pushes filament", () => { expect(block).not.toMatch(/M10[49] S[1-9]\d* T3/); expect(block).not.toMatch(/^G\d[^;\n]*E/m); });
  it("stays 5 mm above the print, all the way", () => {
    const top = readSliced(sliced).topZ, heights = [...block.matchAll(/^G1 .*?Z([\d.]+)/gm)].map((m) => Number(m[1]));
    expect(heights.length).toBeGreaterThan(3); expect(Math.min(...heights)).toBeCloseTo(top + AIR_GAP, 3);
  });
  it("swaps to head 4 once and back once", () => expect(block.match(/^T\d.*$/gm)).toEqual(["T3 A0", "T0"]));
  it("passes the normal safety check too, with no contact at all", () => expect(checkFile(file, sliced)).toMatchObject({ safe: true, contactMm: 0 }));
  it("works for any plan", () => { const print = readSliced(sliced); expect(checkRehearsal(rehearse(print, planShineTest(print), VERSION), sliced)).toEqual([]); });
  it.each<[string, (t: string) => string]>([
    ["a heated head 4", (t) => t.replace("T3 A0", "M104 S220 T3 A0\nT3 A0")],
    ["a stroke on the print", (t) => t.replace(/(; brushing\n[\s\S]*?Z)8\.05/, "$13.05")],
    ["filament", (t) => t.replace(/(; brushing\n[\s\S]*?F2400)/, "$1 E1")],
    ["no way back", (t) => t.replace(/\nT0\nMOVE_TO_DISCARD/, "\nMOVE_TO_DISCARD")],
    ["a move off the bed", (t) => t.replace(/(; brushing\n[\s\S]*?)X127\.8/, "$1X400")],
    ["a changed print", (t) => t.replace("G1 X", "G1  X")],
  ])("refuses %s", (_, edit) => { const t = edit(file); expect(t).not.toBe(file); expect(checkRehearsal(t, sliced).length).toBeGreaterThan(0); });
  it("was accepted by both firmware versions", () => {
    const { firmware } = JSON.parse(read("docs/evidence/rehearsal.json")) as { firmware: Record<string, { accepted: boolean; dockVisits: string[]; brush: { lowestHeightMm: number; brushHeadFilamentSteps: number; inOrder: boolean } }> };
    for (const r of Object.values(firmware)) { expect(r.accepted).toBe(true); expect(r.brush).toMatchObject({ lowestHeightMm: 8.05, brushHeadFilamentSteps: 0, inOrder: true }); }
    expect(Object.keys(firmware)).toEqual(["2.2.0", "2.1.0"]);
  });
});
