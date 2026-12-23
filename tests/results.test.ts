import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { SHINE_TEST } from "../src/core/shine";
import { TEST_PLATE } from "../src/core/testplate";

const read = (f: string) => readFileSync(new URL(`../${f}`, import.meta.url), "utf8");
const [header, ...rows] = read("data/results.csv").trim().split("\n");
const COLUMNS = header.split(",");
const within = (a: number, b: number) => (v: string) => v !== "" && Number(v) >= a && Number(v) <= b;
const text = (v: string) => v.trim() !== "";

/** What each column may hold, given the rest of the row. */
const RULES: Record<string, (v: string, row: Record<string, string>) => boolean> = {
  printed: (v) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v)),
  plate: text, test: (v) => v === "burn" || v === "shine", filament: text, colour: text,
  firmware: (v) => /^\d+\.\d+\.\d+$/.test(v), slicer: text,
  patch: (v, r) => Number.isInteger(Number(v)) && within(1, r.test === "burn" ? TEST_PLATE.speeds.length : SHINE_TEST.speeds.length * SHINE_TEST.heights.length)(v),
  brush_c: within(200, 300), speed_mm_s: within(1, 60), height_mm: within(-0.1, 0.1),
  delta_e: (v, r) => (r.test === "burn" ? within(0, 100)(v) : v === ""),
  gloss: (v, r) => (r.test === "shine" ? /^[0-3]$/.test(v) : v === ""),
  groove: (v) => v === "yes" || v === "no", seen: () => true, photo: text,
};
const problems = (line: string, n: number): string[] => {
  const cells = line.split(",");
  if (cells.length !== COLUMNS.length) return [`row ${n}: ${cells.length} values for ${COLUMNS.length} columns`];
  const row = Object.fromEntries(COLUMNS.map((c, i) => [c, cells[i]]));
  return COLUMNS.filter((c) => !RULES[c](row[c], row)).map((c) => `row ${n}: ${c} is "${row[c]}"`);
};

describe("the table of test prints", () => {
  it("has the columns the protocol explains, in the same order", () => {
    expect(COLUMNS).toEqual(Object.keys(RULES));
    expect([...read("docs/PROTOCOL.md").matchAll(/^\| `(\w+)` \|/gm)].map((m) => m[1])).toEqual(COLUMNS);
  });
  it("holds only rows that fit", () => expect(rows.flatMap((r, i) => problems(r, i + 2))).toEqual([]));
  it("says it is empty for as long as it is", () => expect(read("docs/PROTOCOL.md").includes("No plate has been printed yet")).toBe(rows.length === 0));

  // Made-up rows, only to try the rules on.
  const burn = "2026-12-31,a-1,burn,Maker Wood PLA,oak,2.2.0,2.4.3,1,300,1,0,40.5,,no,,a-1.jpg", shine = "2026-12-31,a-2,shine,Maker PLA,black,2.2.0,2.4.3,15,220,45,-0.1,,2,yes,a smear,a-2.jpg";
  it("takes a good row of each kind", () => expect([burn, shine].flatMap(problems)).toEqual([]));
  it.each([
    ["a date that is not one", burn.replace("2026-12-31", "31.12."), "printed"], ["a patch the plate does not have", burn.replace("2.4.3,1,", "2.4.3,8,"), "patch"],
    ["a brush hotter than the head allows", burn.replace(",300,", ",340,"), "brush_c"], ["a burn without its colour change", burn.replace("40.5", ""), "delta_e"],
    ["gloss as a word", shine.replace(",2,yes", ",nice,yes"), "gloss"], ["no photo", burn.replace("a-1.jpg", ""), "photo"], ["a comma too many", `${burn},x`, "values"],
  ])("names the problem: %s", (_, line, word) => { expect(problems(line, 2)).toHaveLength(1); expect(problems(line, 2)[0]).toContain(word); });
});
