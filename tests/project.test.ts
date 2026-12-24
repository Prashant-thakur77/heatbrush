import { describe, expect, it } from "vitest";
import { strToU8, unzipSync, zipSync } from "fflate";
import { readFileSync } from "node:fs";
import { PNG } from "pngjs";
import { toProfile, type Reading } from "../src/core/calibrate";
import { rampColour } from "../src/core/heat";
import type { Picture } from "../src/core/image";
import { make } from "../src/core/job";
import { readPng, writePng } from "../src/core/png";
import { finishOf, lookOf, pack, readProject, SLIDERS, SWITCHES, writeProject, type Project } from "../src/core/project";
import { checkFile } from "../src/core/safety";
import { card, fixture } from "./util";

/** Every colour and every degree of see-through, which a browser's canvas would round. */
const glass: Picture = { width: 64, height: 50, data: new Uint8ClampedArray(64 * 50 * 4).map((_, i) => (i * 7919 + (i >> 3) * 31) % 256) };
const settings: Project["settings"] = { size: 40, left: 3, up: -2, brightness: 12, contrast: -20, temp: 295, slowest: 2.5, pitch: 0.5, trim: -0.05, "shine-temp": 225, "shine-speed": 30, "shine-trim": 0.05, line: false, even: true, sharpen: false, invert: true, oval: true, fade: true };
const own = toProfile({ bare: [200, 170, 130], patches: [1, 2, 5, 40].map((speed, i) => { const d = [44, 21, 6, 0][i]; return { speed, deltaE: d, rgb: rampColour(d), spread: 0 }; }) } as unknown as Reading, "My oak spool", 300, 0.4, 0.05);
const base: Project = { finish: "wood", colour: "Blue", name: "card", pictures: [card()], squares: 0, drawing: false, settings, plate: { name: "plate.gcode", sliced: fixture("plaque-70") } };
const print = (p: Project) => make(p.pictures, p.plate.sliced, lookOf(p.settings, p.finish === "shine"), finishOf(p)).output;
const refuse = (bytes: Uint8Array) => { try { readProject(bytes); } catch (e) { return (e as Error).message; } return "opened"; };

describe("a saved project makes the same print file again", () => {
  it.each<[string, Project]>([
    ["a photo", base], ["a picture with see-through parts", { ...base, pictures: [glass] }], ["own shades", { ...base, profile: own }],
    ["a sliced file with Windows line endings and an accent in it", { ...base, plate: { name: "Café plate.gcode", sliced: `; Café\r\n${base.plate.sliced.replaceAll("\n", "\r\n")}` } }],
    ["shine with a second picture", { ...base, finish: "shine", pictures: [card(60, 60)], second: { name: "Star", picture: card(80, 40) }, plate: { name: "p", sliced: fixture("pla-plaque-70") } }],
    ["a picture for each tag", { ...base, pictures: [card(), glass, card(90, 40)], about: { name: "a,b,c" }, plate: { name: "tags", sliced: fixture("tags-60-x6") } }],
  ])("%s", (_, p) => {
    const bytes = writeProject(p), back = readProject(bytes), file = print(p);
    expect(print(back) === file).toBe(true);
    expect(checkFile(file, p.plate.sliced).safe).toBe(true);
    const { version: _v, ...rest } = back; expect(Object.keys(rest).sort()).toEqual(Object.entries(p).filter(([, v]) => v !== undefined).map(([k]) => k).sort());
    expect(rest.settings).toEqual(p.settings); expect(rest.about).toEqual(p.about); expect(rest.profile).toEqual(p.profile);
    expect(Buffer.from(writeProject(back)).equals(Buffer.from(bytes))).toBe(true);
  });
  it("own shades change the file, so they have to travel with it", () => expect(print({ ...base, profile: own }) === print(base)).toBe(false));
});

describe("pictures in a project", () => {
  it.each([["solid", card(37, 21)], ["see-through", glass], ["one dot", { width: 1, height: 1, data: new Uint8ClampedArray([1, 2, 3, 4]) }]])("%s: exact, and any program can open it", (_, p) => {
    const file = writePng(p), other = PNG.sync.read(Buffer.from(file));
    expect(Buffer.from(readPng(file, 1e6).data).equals(Buffer.from(p.data))).toBe(true);
    expect([other.width, other.height]).toEqual([p.width, p.height]); expect(other.data.equals(Buffer.from(p.data))).toBe(true);
  });
});

describe("a broken or strange project is refused", () => {
  const good = writeProject({ ...base, pictures: [card(20, 20)] }), files = () => { const { "sums.json": _s, ...f } = unzipSync(good); return f; };
  /** A project someone edited, with its checksums made right again. */
  const edited = (change: (j: Record<string, any>) => void) => { const f = files(), j = JSON.parse(new TextDecoder().decode(f["project.json"])); change(j); f["project.json"] = strToU8(JSON.stringify(j)); return pack(f); };
  it("the good one opens", () => expect(refuse(good)).toBe("opened"));
  it.each<[string, Uint8Array]>([
    ["an empty file", new Uint8Array()], ["a photo", new Uint8Array(readFileSync(new URL("../samples/dog.jpg", import.meta.url)))], ["a print file", strToU8(base.plate.sliced)],
    ["another zip", zipSync({ "a.txt": strToU8("a") })], ["another kind of project", edited((j) => { j.kind = "something"; })],
  ])("%s is not ours", (_, b) => expect(refuse(b)).toContain("not a HeatBrush project"));
  it("cut off anywhere", () => { for (const part of [0.02, 0.3, 0.6, 0.9, 0.999]) expect(refuse(good.slice(0, Math.floor(good.length * part)))).toMatch(/damaged/); });
  it("one changed byte, wherever it is", () => {
    const start = refuse(good); expect(start).toBe("opened");
    for (let k = 0; k < 240; k++) {
      const b = good.slice(), at = Math.floor((k / 240) * b.length); b[at] ^= 0x55; const said = refuse(b);
      // A date or a flag in the zip's own list may change without touching what is inside.
      if (said === "opened") expect(print(readProject(b)) === print(readProject(good)), `byte ${at}`).toBe(true); else expect(said).toMatch(/damaged|not a HeatBrush/);
    }
  });
  it("a file that claims to be huge", () => { const b = good.slice(), v = new DataView(b.buffer); for (let i = 0; i < b.length - 30; i++) if (v.getUint32(i) === 0x504b0102) v.setUint32(i + 24, 0xf0000000, true); expect(refuse(b)).toContain("damaged"); });
  it.each<[string, (j: Record<string, any>) => void, string]>([
    ["a newer format", (j) => { j.format = 2; }, "newer HeatBrush"], ["a brush that is too hot", (j) => { j.settings.temp = 400; }, "“temp”"], ["a speed as text", (j) => { j.settings.slowest = "2"; }, "“slowest”"],
    ["no settings", (j) => { delete j.settings; }, "missing"], ["settings that are a list", (j) => { j.settings = null; }, "missing"], ["a switch that is not one", (j) => { j.settings.oval = 1; }, "“oval”"], ["another way to finish", (j) => { j.finish = "laser"; }, "burn or shine"],
    ["a colour we do not have", (j) => { j.colour = "constructor"; }, "colour"], ["a name that is too long", (j) => { j.name = "x".repeat(300); }, "name"], ["no pictures", (j) => { j.pictures = 0; }, "no picture"], ["more pictures than it holds", (j) => { j.pictures = 2; }, "picture in it"],
    ["shades that are not complete", (j) => { j.profile = { ...own, points: [] }; }, "own shades"], ["shades that never change", (j) => { j.profile = { ...own, points: own.points.map((q) => ({ ...q, deltaE: 1 })) }; }, "own shades"], ["a strange link", (j) => { j.about = { script: "x" }; }, "link"], ["squares that make no sense", (j) => { j.squares = -4; }, "picture settings"],
  ])("%s", (_, change, word) => expect(refuse(edited(change))).toContain(word));
  it("a picture that is not one of ours, or none, or no plate", () => {
    const f = files(); expect(refuse(pack({ ...f, "picture-1.png": strToU8("nope") }))).toContain("picture in it");
    expect(refuse(pack({ ...f, "plate.gcode": new Uint8Array() }))).toContain("plate is missing");
    const { "picture-1.png": _p, ...none } = f; expect(refuse(pack(none))).toContain("picture in it");
    expect(refuse(pack({ ...f, "extra.exe": strToU8("x") }))).toContain("damaged");
  });
});

it("the ends of the sliders are the ones on the page", () => {
  const page = readFileSync(new URL("../burn.html", import.meta.url), "utf8");
  for (const [id, ends] of Object.entries(SLIDERS)) { const m = new RegExp(`type="range" id="${id}" min="([^"]+)" max="([^"]+)"`).exec(page); expect([id, Number(m?.[1]), ...(id === "size" ? [] : [Number(m?.[2])])]).toEqual([id, ends[0], ...(id === "size" ? [] : [ends[1]])]); }
  for (const id of SWITCHES) expect(page).toContain(`id="${id}"`);
});
