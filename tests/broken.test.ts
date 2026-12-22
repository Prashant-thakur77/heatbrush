import { describe, expect, it } from "vitest";
import { broken } from "../src/core/broken";
import { shine } from "../src/core/job";
import { checkFile } from "../src/core/safety";
import { card, fixture } from "./util";

const sliced = fixture("pla-plaque-70"), files = broken(shine(card(), sliced, { size: 40 }).output);

describe("broken shine files", () => {
  it("cover every way to break one", () => expect(files.length).toBe(42));
  it.each(files.map((b) => [b.name, b] as const))("refused: %s", (_, b) => expect(checkFile(b.text, sliced).findings.filter((f) => !f.ok)).not.toEqual([]));
});
