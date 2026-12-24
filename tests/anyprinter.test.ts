import { strFromU8, unzipSync } from "fflate";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { LAMP_TEST, lampParts, lampTest } from "../src/core/anyprinter";
import { SHINE } from "../src/core/shine";

const saved = (f: string) => readFileSync(fileURLToPath(new URL(`../${f}`, import.meta.url)));

describe("the lamp test for any printer", () => {
  const files = unzipSync(lampTest()), model = strFromU8(files["3D/3dmodel.model"]), settings = strFromU8(files["Metadata/model_settings.config"]);
  it("is the file in the samples folder", () => expect(Object.entries(unzipSync(saved("samples/any-printer/lamp-test.3mf"))).map(([n, b]) => [n, strFromU8(b)])).toEqual(Object.entries(files).map(([n, b]) => [n, strFromU8(b)])));
  it("holds shapes and settings, and no print file", () => expect(Object.keys(files).sort()).toEqual(["3D/3dmodel.model", "Metadata/model_settings.config", "[Content_Types].xml", "_rels/.rels"]));
  it("has only closed shapes", () => {
    const bodies = [...model.matchAll(/<mesh>.*?<\/mesh>/g)].map((m) => m[0]);
    expect(bodies).toHaveLength(4);
    for (const b of bodies) {
      const sides = new Map<string, number>();
      for (const t of b.matchAll(/v1="(\d+)" v2="(\d+)" v3="(\d+)"/g)) { const v = t.slice(1, 4).map(Number); for (const [p, q] of [[0, 1], [1, 2], [2, 0]]) { const k = `${v[p]}>${v[q]}`; sides.set(k, (sides.get(k) ?? 0) + 1); } }
      for (const [k, n] of sides) { expect(n).toBe(1); expect(sides.get(k.split(">").reverse().join(">"))).toBe(1); }
    }
  });
  it("irons both hearts with no plastic, a quarter turn apart, at the speed and rows of shine", () => {
    const [plate, one, two, square] = lampParts();
    for (const h of [one, two]) expect(h.settings).toMatchObject({ ironing_type: "top", ironing_flow: "0%", ironing_speed: String(SHINE.speed), ironing_spacing: String(SHINE.pitch) });
    expect(Number(two.settings.ironing_angle) - Number(one.settings.ironing_angle)).toBe(90);
    expect(square.settings.ironing_flow).toBe("10%");
    expect(settings).toContain(`<metadata key="ironing_type" value="no ironing"/>`);
    for (const p of [one, two, square]) {
      expect(p.kind).toBe("modifier_part"); expect(p.from).toBeLessThan(plate.to); expect(p.to).toBeGreaterThan(plate.to);
      for (const [x, y] of p.outline) { expect(Math.abs(x)).toBeLessThan(LAMP_TEST.width / 2 - 2); expect(Math.abs(y)).toBeLessThan(LAMP_TEST.depth / 2 - 2); }
    }
  });
  it("came out right in the slicer for every printer tried", () => {
    const { printers } = JSON.parse(saved("docs/evidence/any-printer.json").toString()) as { printers: { hearts: { plasticMm: number; angle: number; brushedMm: number }[]; square: { plasticMm: number } }[] };
    expect(printers).toHaveLength(5);
    for (const p of printers) { expect(p.hearts.map((h) => h.plasticMm)).toEqual([0, 0]); expect(Math.abs(p.hearts[0].angle - p.hearts[1].angle)).toBe(90); expect(p.square.plasticMm).toBeGreaterThan(0); }
  });
});
