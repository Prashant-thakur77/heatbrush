import { describe, expect, it } from "vitest";
import { checkFile } from "../src/core/safety";
import { burn } from "../src/core/job";
import { broken } from "../scripts/broken-files";
import { card, fixture } from "./util";

describe("safety check", () => {
  it.each(["plaque-70", "coaster-90-ironed", "heart-80-arcs", "two-heights", "tag-60"])("passes a good file: %s", (name) => {
    const sliced = fixture(name);
    const size = name === "two-heights" ? 30 : name === "tag-60" ? 26 : 50;
    const r = checkFile(burn(card(), sliced, { size }).output, sliced);
    expect(r.findings.filter((f) => !f.ok)).toEqual([]);
    expect(r.safe).toBe(true);
  });
  const sliced = fixture("tag-60");
  const good = burn(card(), sliced, { size: 26 }).output;
  it.each(broken(good).map((b) => [b.name, b] as const))("rejects: %s", (_, b) => {
    expect(b.text).not.toBe(good);
    const r = checkFile(b.text, sliced);
    expect(r.safe).toBe(false);
    expect(r.findings.filter((f) => !f.ok).map((f) => f.id)).toContain(b.rule);
  });
  it("rejects a plain sliced file", () => expect(checkFile(sliced).safe).toBe(false));
  it("keeps every original line", () => {
    const out = good.split("\n"); const a = out.indexOf("; HEATBRUSH BLOCK START"), z = out.indexOf("; HEATBRUSH BLOCK END");
    expect([...out.slice(0, a), ...out.slice(z + 1)].join("\n")).toBe(sliced);
  });
});
