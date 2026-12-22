import { describe, expect, it } from "vitest";
import fit from "../science/fit.json";
import { CONTACT, overlapGain, publishedProfile as P, rate } from "../src/core/heat";
import { darkestShade, defaultBrush, planBrush } from "../src/core/plan";
import { addDose, rmsError, shadesFrom } from "../src/core/render";
import { burn } from "../src/core/job";
import { makeGrid } from "../src/core/grid";
import { readSliced } from "../src/core/gcode";
import { deltaE, rgbToLab } from "../src/core/colour";
import { card, fixture, flat } from "./util";

describe("heat model", () => {
  it("matches the fit", () => expect(1 / rate(300)).toBeCloseTo(fit.slowdownFrom340To300, 1));
  it("goes darker with more heat, and back again", () => {
    let last = -1;
    for (let d = 0.02; d <= 1; d += 0.02) { const s = P.shade(d); expect(s).toBeGreaterThan(last); last = s; expect(P.dose(s)).toBeCloseTo(d, 3); }
    expect(P.shade(0)).toBe(0);
    expect(P.shade(5)).toBe(1);
  });
  it("shade colours sit at the stated distance from bare wood", () => {
    const bare = rgbToLab(P.colour(0));
    for (const s of [0.2, 0.4, 0.6]) expect(deltaE(rgbToLab(P.colour(s)), bare)).toBeCloseTo(s * P.maxDeltaE, -0.5);
  });
  it("one centre pass at 1 mm/s and 340 C is dose 1", () => {
    const g = makeGrid(0, -1, 20, 1, 0.1);
    addDose(g, [{ x1: 0, y1: 0, x2: 20, y2: 0, speed: 1 }], 340);
    expect(g.data[10 * g.w + 100]).toBeCloseTo(1, 3);
  });
  it("overlapping rows add up to the closed form, pi/4 x width / pitch", () => {
    expect(overlapGain(0.4)).toBeCloseTo((Math.PI / 4) * (CONTACT / 0.4), 6);
    const g = makeGrid(0, 0, 20, 8, 0.2);
    addDose(g, Array.from({ length: 21 }, (_, i) => ({ x1: 0, y1: i * 0.4, x2: 20, y2: i * 0.4, speed: 2 })), 340);
    // Average over two whole rows, on and between them
    const mean = [18, 19, 20, 21].reduce((a, j) => a + g.data[j * g.w + 50], 0) / 4;
    expect(mean / (overlapGain(0.4) / 2)).toBeGreaterThan(0.97);
    expect(mean / (overlapGain(0.4) / 2)).toBeLessThan(1.03);
  });
});

describe("planner", () => {
  const print = readSliced(fixture("plaque-70"));
  it("gives an even picture one even speed inside the picture", () => {
    const j = burn(flat(120), print, { size: 40, localContrast: false, sharpen: false });
    const near = j.plan.runs.flat().filter((m) => m.y1 === m.y2 && Math.abs(m.y1 - 136) < 10 && Math.min(m.x1, m.x2) < 143 && Math.max(m.x1, m.x2) > 128).map((m) => m.speed);
    expect(near.length).toBeGreaterThan(40);
    expect(Math.max(...near) / Math.min(...near)).toBeLessThan(1.1);
  });
  it("stays inside the speed limits", () => {
    for (const s of burn(card(), print).plan.runs.flat()) { expect(s.speed).toBeGreaterThanOrEqual(1.5 - 1e-9); expect(s.speed).toBeLessThanOrEqual(40 + 1e-9); }
  });
  it("beats the plain mapping", () => {
    const err = [false, true].map((correct) => { const j = burn(card(), print, {}, { correct }); return rmsError(j.want, shadesFrom(j.plan.runs.flat(), j.want, 300, P), j.plan.darkest, P); });
    expect(err[1]).toBeLessThan(err[0] * 0.95);
  });
  it("skips blank areas", () => {
    const logo = card(); for (let i = 0; i < logo.data.length; i += 4) if ((i / 4) % 120 > 30) logo.data[i] = logo.data[i + 1] = logo.data[i + 2] = 255;
    expect(burn(logo, print, { localContrast: false }).plan.contactMm).toBeLessThan(burn(card(), print).plan.contactMm * 0.45);
  });
  it("says so when there is nothing to burn", () => expect(() => burn(flat(255), print, { localContrast: false })).toThrow(/Nothing to burn/));
  it("refuses settings the U1 cannot do", () => {
    const want = makeGrid(120, 120, 150, 150, 0.2);
    for (const bad of [{ temp: 320 }, { slowest: 0.5 }, { pitch: 0.1 }, { fastest: 200 }]) expect(() => planBrush(want, print.mask, { ...defaultBrush, ...bad })).toThrow();
  });
  it("reaches at least 40 Delta E at the default speed, on paper", () => expect(darkestShade(defaultBrush) * P.maxDeltaE).toBeGreaterThan(40));
});
