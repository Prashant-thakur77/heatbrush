import { describe, expect, it } from "vitest";
import { readSliced } from "../src/core/gcode";
import { burn, burnSet } from "../src/core/job";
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
  it("lets the hot empty nozzle drip and wipes it before the first stroke, away from the print", () => {
    const at = lines.indexOf("G4 P20000");
    expect(lines[at - 1]).toBe("M109 S300 T3 A0"); expect(lines[at - 2]).toBe("MOVE_TO_DISCARD_FILAMENT_POSITION"); expect(lines[at + 1]).toBe("ROUGHLY_CLEAN_NOZZLE");
    expect(at).toBeLessThan(lines.indexOf("; brushing"));
  });
  it("refuses a wait over the print, or one of another length", () => {
    const at = lines.indexOf("; brushing"), stroke = lines.findIndex((l, i) => i > at && /^G1 X\S+ Y\S+ F/.test(l)) + 3;
    for (const [i, wait] of [[stroke, "G4 P20000"], [lines.indexOf("G4 P20000"), "G4 P900000"], [lines.indexOf("G4 P20000"), "G4 S20"]] as const) {
      const l = [...lines]; l.splice(i, 1, wait, l[i]);
      expect(failed(out.replace(lines.join("\n"), l.join("\n")), sliced), wait).not.toEqual([]);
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

describe("part names and parts inside parts", () => {
  const sliced = fixture("plaque-70"), name = readSliced(sliced).objects[0].name;
  it.each(["Müller_杯垫.stl_id_0_copy_0", "Ünïcode"])("keeps a name in any alphabet: %s", (other) => {
    const s = sliced.replaceAll(name, other), out = burn(card(), s, { size: 30 }).output;
    expect(step(out)).toContain(`EXCLUDE_OBJECT_START NAME=${other}`);
    expect(failed(out, s)).toEqual([]);
  });
  it("leaves out a name the firmware could misread", () => {
    const s = sliced.replaceAll(name, 'a"b'), out = burn(card(), s, { size: 30 }).output;
    expect(step(out).filter((l) => l.startsWith("EXCLUDE"))).toEqual([]);
    expect(failed(out, s)).toEqual([]);
  });
  it("gives a plate inside a ring its own name", () => {
    const at = sliced.indexOf("EXCLUDE_OBJECT_DEFINE"), s = `${sliced.slice(0, at)}EXCLUDE_OBJECT_DEFINE NAME=ring CENTER=135,135 POLYGON=[[20,20],[250,20],[250,250],[20,250],[20,20]]\n${sliced.slice(at)}`;
    expect(new Set(step(burn(card(), s, { size: 30 }).output).filter((l) => l.startsWith("EXCLUDE_OBJECT_START")))).toEqual(new Set([`EXCLUDE_OBJECT_START NAME=${name}`]));
  });
});

describe("a file from somewhere else, without its sliced file", () => {
  const out = burn(card(), fixture("plaque-70"), { size: 30 }).output;
  it("still finds a head that is too hot", () => expect(checkFile(out.replace(";LAYER_CHANGE", "M104 S350 T3 A0\n;LAYER_CHANGE")).findings.filter((f) => !f.ok).map((f) => f.id)).toEqual(["temp"]));
  it("still finds a move after the brush step", () => expect(checkFile(out.replace("; HEATBRUSH BLOCK END", "; HEATBRUSH BLOCK END\nG1 X135 Y135 Z1 F6000")).findings.filter((f) => !f.ok).map((f) => f.id)).toContain("back"));
});

describe("plates of one height", () => {
  it("get no note about plain ones", () => expect(readSliced(fixture("three-tags")).warnings.filter((n) => /lower than/.test(n.text))).toEqual([]));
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
