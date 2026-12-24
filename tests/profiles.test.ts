import { existsSync, readdirSync, readFileSync } from "node:fs";
import Ajv2020 from "ajv/dist/2020";
import { describe, expect, it } from "vitest";
import schema from "../profiles/schema.json";
import index from "../profiles/index.json";
import { deltaE, rgbToLab, type RGB } from "../src/core/colour";
import { overlapGain, publishedProfile, rate } from "../src/core/heat";
import { formProblems, profileProblems, type ProfileIndex, type SharedProfile } from "../src/core/profile";
import { fileURLToPath } from "node:url";

const folder = fileURLToPath(new URL("../profiles/", import.meta.url));
const bare: RGB = [194, 167, 125];
const shade = (rgb: RGB, speed: number) => ({ speed, deltaE: Math.round(deltaE(rgbToLab(rgb), rgbToLab(bare)) * 10) / 10, rgb });
/** Made up for these tests. It is not a filament. */
const good = (): SharedProfile => ({
  kind: "heatbrush-profile", name: "Test Brand Test Wood", temp: 300, pitch: 0.4, trim: 0, bare,
  points: [shade([60, 40, 28], 1), shade([88, 62, 42], 1.5), shade([120, 92, 64], 2), shade([150, 120, 84], 3), shade([170, 142, 102], 5), shade([186, 158, 117], 10), shade([193, 166, 124], 40)],
  about: { brand: "Test Brand", product: "Test Wood", colour: "Oak", firmware: "2.2.0", printed: "2026-12-31", photo: "test-wood.jpg" },
});
const edit = (f: (p: any) => void) => { const p = good(); f(p); return p; }; // eslint-disable-line @typescript-eslint/no-explicit-any
const ajv = new Ajv2020({ formats: { date: (s: string) => /^\d{4}-\d\d-\d\d$/.test(s) && !Number.isNaN(Date.parse(s)) } }), fits = ajv.compile(schema);

describe("the form of a profile", () => {
  const cases: [string, unknown, RegExp | null][] = [
    ["a good one", good(), null], ["one without about", edit((p) => { delete p.about; }), null], ["one without trim", edit((p) => { delete p.trim; }), null],
    ["a list", [], /not a HeatBrush profile/], ["another kind", { kind: "recipe" }, /not a HeatBrush profile/], ["nothing", null, /not a HeatBrush profile/],
    ["an empty name", edit((p) => { p.name = " "; }), /^name/], ["a long name", edit((p) => { p.name = "a".repeat(81); }), /^name/],
    ["a brush above 300 °C", edit((p) => { p.temp = 340; }), /^temp/], ["heat as text", edit((p) => { p.temp = "300"; }), /^temp/], ["wide rows", edit((p) => { p.pitch = 1; }), /^pitch/], ["a deep brush", edit((p) => { p.trim = -0.2; }), /^trim/],
    ["two colours only", edit((p) => { p.bare = [1, 2]; }), /^bare/], ["a colour over 255", edit((p) => { p.bare = [256, 2, 3]; }), /^bare/],
    ["two patches", edit((p) => { p.points.length = 2; }), /^points: give/], ["a patch that is a number", edit((p) => { p.points[1] = 3; }), /patch 2: this is not/], ["a crawling patch", edit((p) => { p.points[0].speed = 0.5; }), /patch 1: speed/],
    ["a negative change", edit((p) => { p.points[2].deltaE = -1; }), /patch 3: deltaE/], ["half a colour", edit((p) => { p.points[2].rgb = [1.5, 2, 3]; }), /patch 3: rgb/],
    ["no brand", edit((p) => { delete p.about.brand; }), /about, brand/], ["a date in words", edit((p) => { p.about.printed = "31 December"; }), /about, printed/], ["a photo in another folder", edit((p) => { p.about.photo = "../me.jpg"; }), /about, photo/], ["about as text", edit((p) => { p.about = "oak"; }), /^about/], ["an empty note", edit((p) => { p.about.notes = ""; }), /about, notes/],
  ];
  it.each(cases)("%s", (_, p, says) => {
    const found = formProblems(p);
    if (says) expect(found.join("\n")).toMatch(says); else expect(found).toEqual([]);
    expect(fits(p), "the schema and the tool disagree").toBe(!says);
  });
});

describe("what a shared profile needs on top", () => {
  it("passes a complete one", () => expect(profileProblems(good(), true)).toEqual([]));
  const cases: [string, SharedProfile, RegExp][] = [
    ["a colour that does not fit its number", edit((p) => { p.points[0].deltaE = 20; }), /patch 1: its colour is/],
    ["the same speed twice", edit((p) => { p.points[1].speed = 1; }), /same speed/],
    ["a brush height", edit((p) => { p.trim = 0.05; }), /^trim: set it to 0/],
    ["no word on where it comes from", edit((p) => { delete p.about; }), /^about/],
    ["a practice photo", edit((p) => { p.name = "Practice photo"; }), /practice photos/],
    ["wood that did not change", edit((p) => { p.points = p.points.map((q: { speed: number }) => ({ speed: q.speed, deltaE: 0, rgb: bare })); }), /no change in colour/],
  ];
  it.each(cases)("%s", (_, p, says) => expect(profileProblems(p, true).join("\n")).toMatch(says));
  it("a prediction dressed up as a print", () => {
    const k = rate(300) * overlapGain(0.4), points = [1, 1.5, 2, 3, 5, 10, 40].map((speed) => { const s = publishedProfile.shade(k / speed), rgb = publishedProfile.colour(s).map(Math.round) as RGB; return { speed, deltaE: Math.round(s * publishedProfile.maxDeltaE * 10) / 10, rgb }; });
    expect(profileProblems({ ...good(), bare: publishedProfile.colour(0).map(Math.round) as RGB, points }, true).join("\n")).toMatch(/computed file/);
  });
});

describe("the shared list", () => {
  const list = index as ProfileIndex, files = readdirSync(folder).filter((f) => f.endsWith(".json") && f !== "schema.json" && f !== "index.json");
  it("names every file in the folder, once", () => expect(list.profiles.map((p) => p.file).sort()).toEqual(files.sort()));
  it("holds only complete profiles with their photo", () => {
    for (const row of list.profiles) {
      const p = JSON.parse(readFileSync(folder + row.file, "utf8")) as SharedProfile;
      expect(profileProblems(p, true), row.file).toEqual([]);
      expect(row).toEqual({ file: row.file, name: p.name, brand: p.about.brand, product: p.about.product, colour: p.about.colour, temp: p.temp });
      expect(existsSync(folder + p.about.photo), `${row.file}: the photo is missing`).toBe(true);
    }
  });
});
