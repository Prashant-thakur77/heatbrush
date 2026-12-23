import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import * as block from "../src/core/block";
import * as gcode from "../src/core/gcode";
import * as heat from "../src/core/heat";
import * as job from "../src/core/job";
import * as plan from "../src/core/plan";
import * as safety from "../src/core/safety";
import * as shine from "../src/core/shine";
import * as u1 from "../src/core/u1";
import { card, fixture, flat } from "./util";

const code: Record<string, unknown> = { block, gcode, heat, job, plan, safety, shine, u1 };
const at = (path: string) => path.split(".").reduce<unknown>((o, k) => (o as Record<string, unknown>)?.[k], code);
const numbers = (s: string) => (s.match(/\d+(?:\.\d+)?/g) ?? []).map(Number);

/** Each row of docs/PARAMETERS.md: the numbers it shows, and the values in the code it names. */
const rows = readFileSync(new URL("../docs/PARAMETERS.md", import.meta.url), "utf8").split("\n").flatMap((l) => {
  const cells = l.split("|").slice(1, -1).map((c) => c.trim()), names = [...(cells.at(-1) ?? "").matchAll(/`([\w.]+)`/g)].map((m) => m[1]);
  return names.length ? [{ what: cells[0], names, shown: numbers(cells.length === 6 ? `${cells[1]} ${cells[2]}` : cells[1]) }] : [];
});

describe("docs/PARAMETERS.md matches the code", () => {
  it("lists the settings", () => expect(rows.length).toBeGreaterThan(25));
  it.each(rows)("$what: $names", ({ names, shown }) => {
    const real = names.flatMap((n) => { const v = at(n); expect(v, n).toBeDefined(); return (Array.isArray(v) ? v : [v]) as number[]; });
    expect(shown.map((n) => +n.toFixed(2))).toEqual(real.map((n) => +n.toFixed(n > 40 ? 1 : 2)));
  });
});

describe("a setting outside its range is refused, and one at the end of it is not", () => {
  const wood = gcode.readSliced(fixture("plaque-70")), pla = gcode.readSliced(fixture("pla-plaque-70")), size = { size: 20 }, L = plan.LIMITS, S = shine.SHINE_LIMITS;
  const burn = (b: object) => () => job.burn(card(), wood, size, b), polish = (b: object) => () => job.shine(flat(0), pla, size, b);
  it.each([["heat", { temp: L.temp[0] }], ["heat", { temp: L.temp[1] }], ["slowest", { slowest: L.speed[0] }], ["fastest", { fastest: L.speed[1] }], ["rows", { pitch: L.pitch[0] }], ["rows", { pitch: L.pitch[1] }], ["height", { trim: plan.MOST_TRIM }], ["height", { trim: -plan.MOST_TRIM }], ["edge", { inset: L.inset }]])("burn, %s %o is taken", (_, b) => expect(burn(b)).not.toThrow());
  it.each([["heat", { temp: L.temp[0] - 1 }], ["heat", { temp: L.temp[1] + 1 }], ["slowest", { slowest: L.speed[0] - 0.1 }], ["fastest", { fastest: L.speed[1] + 1 }], ["rows", { pitch: L.pitch[0] - 0.05 }], ["rows", { pitch: L.pitch[1] + 0.05 }], ["height", { trim: plan.MOST_TRIM + 0.01 }], ["edge", { inset: L.inset - 0.1 }]])("burn, %s %o is refused", (_, b) => expect(burn(b)).toThrow());
  it.each([{ temp: shine.SHINE.coolest }, { temp: shine.SHINE.hottest }, { speed: S.speed[0] }, { speed: S.speed[1] }, { pitch: S.pitch[0] }, { pitch: S.pitch[1] }])("shine, %o is taken", (b) => expect(polish(b)).not.toThrow());
  it.each([{ temp: shine.SHINE.coolest - 1 }, { temp: shine.SHINE.hottest + 1 }, { speed: S.speed[0] - 1 }, { speed: S.speed[1] + 1 }, { pitch: S.pitch[0] - 0.05 }, { pitch: S.pitch[1] + 0.05 }, { trim: -plan.MOST_TRIM - 0.01 }])("shine, %o is refused", (b) => expect(polish(b)).toThrow());
  it("a print cooler or hotter than shine allows gets the nearest heat", () => {
    expect(shine.shineTemp({ ...pla, nozzleTemp: 180 })).toBe(shine.SHINE.coolest);
    expect(shine.shineTemp({ ...pla, nozzleTemp: 290 })).toBe(shine.SHINE.hottest);
  });
});
