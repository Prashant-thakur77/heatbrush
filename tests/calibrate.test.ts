import { describe, expect, it } from "vitest";
import { readSliced } from "../src/core/gcode";
import { centre } from "../src/core/job";
import { planTestPlate, TEST_PLATE } from "../src/core/testplate";
import { loadProfile, readTestPhoto, toProfile } from "../src/core/calibrate";
import { publishedProfile, type Profile } from "../src/core/heat";
import { writeBrushed } from "../src/core/block";
import { checkFile } from "../src/core/safety";
import { burn } from "../src/core/job";
import { fakePhoto } from "../scripts/fake-photo";
import { card, fixture } from "./util";

const print = readSliced(fixture("test-plate"));
const plan = planTestPlate(print);
const c = centre(print.mask);
const corners = [{ x: 90, y: 80 }, { x: 930, y: 130 }, { x: 900, y: 470 }, { x: 60, y: 440 }];
/** A filament that darkens less than the published one */
const weak: Profile = { ...publishedProfile, shade: (d) => 0.6 * publishedProfile.shade(d) };
const photo = (truth: Profile, light = 0.25, noise = 6, pins = corners) => fakePhoto(plan, print.mask, c, truth, pins, { light, noise });

describe("test plate", () => {
  it("is a safe file and takes about 8 minutes of brushing", () => {
    const r = checkFile(writeBrushed(print, plan, "test"), fixture("test-plate"));
    expect(r.findings.filter((f) => !f.ok)).toEqual([]);
    expect(plan.brushSeconds / 60).toBeLessThan(10);
  });
  it("refuses other plates", () => expect(() => planTestPlate(readSliced(fixture("plaque-70")))).toThrow(/80 x 32 mm test plate/));
});

describe("reading the photo", () => {
  const close = (truth: Profile, light: number, noise: number) => {
    const r = readTestPhoto(photo(truth, light, noise), corners);
    return r.patches.map((p, i) => p.deltaE - truth.shade(plan.settings.profile.dose(publishedProfile.shade((0.3877 * 2.5525) / TEST_PLATE.speeds[i]))) * truth.maxDeltaE);
  };
  it("recovers the shades within 4 Delta E, tilted, unevenly lit and noisy", () => {
    for (const e of close(publishedProfile, 0.25, 6)) expect(Math.abs(e)).toBeLessThan(4);
    for (const e of close(weak, 0.25, 6)) expect(Math.abs(e)).toBeLessThan(4);
  });
  it("says shades work when they do", () => expect(readTestPhoto(photo(publishedProfile), corners).verdict).toBe("shades"));
  it("says nothing happened on a plate that did not change", () => {
    const r = readTestPhoto(photo({ ...publishedProfile, shade: () => 0 }), corners);
    expect(r.verdict).toBe("none");
  });
  it("reads an upside-down photo", () => {
    const turned = [corners[2], corners[3], corners[0], corners[1]];
    const r = readTestPhoto(photo(publishedProfile, 0.1, 3, turned), corners);
    expect(r.flipped).toBe(true);
    expect(r.verdict).toBe("shades");
  });
  it("explains bad pins", () => {
    const p = photo(publishedProfile);
    expect(() => readTestPhoto(p, [corners[1], corners[0], corners[3], corners[2]])).toThrow(/crossed/);
    expect(() => readTestPhoto(p, corners.map((q) => ({ x: q.x / 10, y: q.y / 10 })))).toThrow(/too small/);
  });
});

describe("using a measured profile", () => {
  const saved = toProfile(readTestPhoto(photo(weak), corners), "My wood", 300, 0.4);
  const p = loadProfile(JSON.parse(JSON.stringify(saved)));
  it("round-trips and only goes one way", () => {
    let last = -1;
    for (let d = 0.01; d < 1.2; d += 0.01) { const s = p.shade(d); expect(s).toBeGreaterThanOrEqual(last); last = s; }
    for (const s of [0.2, 0.5, 0.9]) expect(p.shade(p.dose(s))).toBeCloseTo(s, 4);
    expect(p.maxDeltaE).toBeGreaterThan(30);
  });
  it("changes the plan and still passes the safety check", () => {
    const sliced = fixture("plaque-70");
    const a = burn(card(), sliced), b = burn(card(), sliced, {}, { profile: p });
    expect(b.output).not.toBe(a.output);
    expect(checkFile(b.output, sliced).safe).toBe(true);
  });
  it("refuses junk", () => expect(() => loadProfile({} as never)).toThrow(/not a HeatBrush profile/));
});
