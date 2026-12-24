import { describe, expect, it } from "vitest";
import { VERSION } from "../src/core/job";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const read = (f: string) => readFileSync(root + f, "utf8");
const evidence = Object.fromEntries(readdirSync(`${root}docs/evidence`).filter((f) => f.endsWith(".json")).map((f) => [f.replace(".json", ""), JSON.parse(read(`docs/evidence/${f}`))]));

/** docs/CLAIMS.md rows look like: | claim | `value` | `pictures.averageDrop` | */
const claims = existsSync(`${root}docs/CLAIMS.md`)
  ? read("docs/CLAIMS.md").split("\n").flatMap((l) => { const m = /^\|\s*(.+?)\s*\|\s*`([^`]+)`\s*\|\s*`([\w.[\]\s/~-]+)`\s*\|/.exec(l); return m ? [{ claim: m[1], value: m[2], path: m[3] }] : []; })
  : [];

describe("every published number matches the saved run", () => {
  it("has claims to check", () => expect(claims.length).toBeGreaterThan(10));
  it.each(claims)("$claim = $value", ({ value, path }) => {
    const got = path.split(".").reduce<unknown>((o, k) => (o as Record<string, unknown>)?.[k.replace(/~/g, ".")], evidence);
    expect(String(got)).toBe(value);
  });
});

/** Numbers a reader would see: no code, links, headings' ordinals or the names U1, STL and the like. */
const numbers = (text: string) => [...text.replace(/```[\s\S]*?```/g, "").replace(/`[^`\n]*`/g, "").replace(/\]\([^)]*\)/g, "]").replace(/<[^>]+>/g, "").replace(/^\s*(#+ )?\d+\.\s/gm, "").matchAll(/(?<![\w.])\d+(?:\.\d+)*(?![\w])/g)].map((m) => m[0]);

describe("no number is used without a source", () => {
  const known = new Set([...claims.flatMap((c) => c.value.match(/\d+(?:\.\d+)*/g) ?? []), ...numbers(read("docs/CLAIMS.md"))]);
  // Counts a reader can check by looking: steps, heads and versions of nothing measured.
  for (const n of ["1", "2", "3", "4"]) known.add(n);
  const pages = readdirSync(root).filter((f) => f.endsWith(".html"));
  // Scripts, styles, print-file lines and the readouts a script fills in are not claims.
  const shown = (f: string) => (f.endsWith(".html") ? read(f).replace(/<(script|style|code|dt|head|output)\b[\s\S]*?<\/\1>|<p class="clock">[\s\S]*?<\/p>/g, "") : f === "CHANGELOG.md" ? read(f).replace(/^## \S+$|^\d+ \w+ \d{4}$/gm, "") : read(f));
  it.each(["README.md", "CHANGELOG.md", ...readdirSync(`${root}docs`).filter((f) => f.endsWith(".md") && f !== "CLAIMS.md").map((f) => `docs/${f}`), "profiles/README.md", ...pages])("%s", (f) => expect(numbers(shown(f)).filter((n) => !known.has(n))).toEqual([]));
});

describe("links between the pages of the repository", () => {
  const pages = ["README.md", "CHANGELOG.md", "CONTRIBUTING.md", "profiles/README.md", "samples/ready/README.md", ...readdirSync(`${root}docs`).filter((f) => f.endsWith(".md")).map((f) => `docs/${f}`)];
  /** The name GitHub gives a heading. */
  const anchors = (f: string) => new Set([...read(f).replace(/```[\s\S]*?```/g, "").matchAll(/^#+ (.+)$/gm)].map((m) => m[1].toLowerCase().replace(/`/g, "").replace(/[^\p{L}\p{N}\s_-]/gu, "").replace(/ /g, "-")));
  it.each(pages)("%s", (f) => {
    const dead = [...read(f).replace(/```[\s\S]*?```/g, "").matchAll(/(?:\]\(|(?:src|href)=")([^)"\s]+)/g)].map((m) => m[1]).filter((to) => !/^(https?:|mailto:)/.test(to)).filter((to) => {
      const [path, name] = to.split("#"), file = path ? new URL(path, `file:///${f}`).pathname.slice(1) : f;
      return !existsSync(root + file) || (name && !anchors(file).has(name));
    });
    expect(dead).toEqual([]);
  });
});

it("the version in print files, the package and the newest entry of the changes agree", () => {
  const { version } = JSON.parse(read("package.json"));
  expect(VERSION).toBe(version);
  // A section named Unreleased may sit above it.
  expect(/^## (\d\S*)$/m.exec(read("CHANGELOG.md"))?.[1]).toBe(version);
});
