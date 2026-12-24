import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { readSliced } from "../src/core/gcode";
import { VERSION } from "../src/core/job";
import { checkFile } from "../src/core/safety";

const read = (f: string) => readFileSync(fileURLToPath(new URL(`../${f}`, import.meta.url)), "utf8");
const START = "; HEATBRUSH BLOCK START", END = "; HEATBRUSH BLOCK END";

describe("the night plate: three heads print, the empty fourth polishes", () => {
  const file = read("samples/four-heads/night.gcode"), from = file.indexOf(START), to = file.indexOf("\n", file.indexOf(END)) + 1, block = file.slice(from, to), printed = file.slice(0, from);
  const heads = (text: string) => [...text.matchAll(/^T([0-3])\b/gm)].map((t) => Number(t[1]) + 1);
  it("is the file of this version", () => expect(file).toContain(VERSION));
  it("passes the safety check", () => { const r = checkFile(file); expect(r.findings.filter((f) => !f.ok)).toEqual([]); expect(r.contactMm).toBeGreaterThan(500); });
  it("prints with heads 1, 2 and 3 and never with head 4", () => expect([...new Set(heads(printed))].sort()).toEqual([1, 2, 3]));
  it("takes head 4 once, then gives back the head that printed last", () => expect(heads(block)).toEqual([4, heads(printed).at(-1)]));
  it("pushes no plastic while head 4 is out", () => expect(block.slice(0, block.lastIndexOf("\nT")).split("\n").filter((l) => /^G[0-3] .*E/.test(l))).toEqual([]));
  it("polishes at normal PLA heat", () => expect(block).toMatch(/^M109 S220 T3/m));
  it("is still a readable print file with one flat top", () => { const p = readSliced(printed + file.slice(to)); expect(p.topZ).toBeCloseTo(2.45, 2); });
  it("was accepted by the firmware, with no filament from head 4", () => {
    const { firmware } = JSON.parse(read("docs/evidence/four-heads.json")) as { firmware: { accepted: boolean; filamentMotorSteps: Record<string, number>; brush: { inOrder: boolean; brushHeadFilamentSteps: number } } };
    expect(firmware).toMatchObject({ accepted: true, brush: { inOrder: true, brushHeadFilamentSteps: 0 } });
    expect(Object.entries(firmware.filamentMotorSteps).filter(([, n]) => n > 0).map(([h]) => h)).toEqual(["head 1", "head 2", "head 3"]);
  });
});
