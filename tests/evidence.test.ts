import { describe, expect, it } from "vitest";
import { existsSync, readFileSync, readdirSync } from "node:fs";

const root = new URL("..", import.meta.url).pathname;
const read = (f: string) => readFileSync(root + f, "utf8");
const evidence = Object.fromEntries(readdirSync(`${root}docs/evidence`).filter((f) => f.endsWith(".json")).map((f) => [f.replace(".json", ""), JSON.parse(read(`docs/evidence/${f}`))]));

/** docs/CLAIMS.md rows look like: | claim | `value` | `pictures.averageDrop` | */
const claims = existsSync(`${root}docs/CLAIMS.md`)
  ? read("docs/CLAIMS.md").split("\n").flatMap((l) => { const m = /^\|\s*(.+?)\s*\|\s*`([^`]+)`\s*\|\s*`([\w.[\]\s/-]+)`\s*\|/.exec(l); return m ? [{ claim: m[1], value: m[2], path: m[3] }] : []; })
  : [];

describe("every published number matches the saved run", () => {
  it("has claims to check", () => expect(claims.length).toBeGreaterThan(10));
  it.each(claims)("$claim = $value", ({ value, path }) => {
    const got = path.split(".").reduce<unknown>((o, k) => (o as Record<string, unknown>)?.[k.replace(/~/g, ".")], evidence);
    expect(String(got)).toBe(value);
  });
});
