import { describe, expect, it } from "vitest";
import { existsSync, readFileSync, readdirSync } from "node:fs";

const root = new URL("..", import.meta.url).pathname;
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
  const shown = (f: string) => (f.endsWith(".html") ? read(f).replace(/<(script|style|code|dt|head|output)\b[\s\S]*?<\/\1>|<p class="clock">[\s\S]*?<\/p>/g, "") : read(f));
  it.each(["README.md", "docs/EVAL.md", ...pages])("%s", (f) => expect(numbers(shown(f)).filter((n) => !known.has(n))).toEqual([]));
});
