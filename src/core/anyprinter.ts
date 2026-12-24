import { strToU8, zipSync, type Zippable } from "fflate";
import { outline, triangulate } from "./plate";
import { SHINE } from "./shine";
import { patchCentre, TEST_PLATE } from "./testplate";

/**
 * Small plates that any single-nozzle printer can make. The slicer writes every move itself, and irons the marked parts with no plastic at all.
 * The lamp test, any PLA: two hearts, their rows a quarter turn apart. Does an empty pass polish?
 * The brown test, wood PLA: seven squares, each at its own speed, where the U1 test plate has them. Does slow come out darker?
 */
export const LAMP_TEST = { width: 80, depth: 40, thickness: 2, heart: 28, square: 9 } as const;

type Point = [number, number];
export type Part = {
  name: string; kind: "normal_part" | "modifier_part"; from: number; to: number; settings: Record<string, string>; outline: Point[];
  /** More pieces of the same part, each with an outline of its own */
  more?: Point[][];
};

const NO_PLASTIC = { ironing_type: "top", ironing_flow: "0%", ironing_speed: String(SHINE.speed), ironing_spacing: String(SHINE.pitch), ironing_angle_fixed: "1" };

/** Rows this close make up for a nozzle that is cooler than the 300 C of a U1. */
export const BROWN_TEST = { width: TEST_PLATE.width, depth: TEST_PLATE.height, thickness: 2, temp: 240, pitch: 0.1, speeds: TEST_PLATE.speeds, patch: TEST_PLATE.patch } as const;

const box = (w: number, h: number): Point[] => [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]];
const at = (p: Point[], x: number, y = 0): Point[] => p.map(([a, b]) => [a + x, b + y]);

export function brownParts(): Part[] {
  const T = BROWN_TEST;
  return [
    { name: "plate", kind: "normal_part", outline: box(T.width, T.depth), from: 0, to: T.thickness, settings: {} },
    ...T.speeds.map((speed, i): Part => ({ name: `square, no plastic, ${speed} mm/s`, kind: "modifier_part", from: T.thickness - 0.7, to: T.thickness + 0.5, outline: at(box(T.patch, T.patch), patchCentre(i).x, patchCentre(i).y), settings: { ...NO_PLASTIC, ironing_speed: String(speed), ironing_spacing: String(T.pitch), ironing_angle: "0" } })),
  ];
}

export function lampParts(): Part[] {
  const T = LAMP_TEST;
  const top = { kind: "modifier_part" as const, from: T.thickness - 0.7, to: T.thickness + 0.5 }, heart = outline("heart", T.heart);
  return [
    { name: "plate", kind: "normal_part", outline: box(T.width, T.depth), from: 0, to: T.thickness, settings: {} },
    { name: "heart 1, no plastic", ...top, outline: at(heart, -23), settings: { ...NO_PLASTIC, ironing_angle: "0" } },
    { name: "heart 2, no plastic, rows turned", ...top, outline: at(heart, 23), settings: { ...NO_PLASTIC, ironing_angle: "90" } },
    { name: "square, normal ironing", ...top, outline: at(box(T.square, T.square), 0, -12), settings: { ...NO_PLASTIC, ironing_flow: "10%", ironing_angle: "0" } },
  ];
}

const xml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
const f = (n: number) => String(Number(n.toFixed(4)));

function mesh(p: Part): string {
  const tri = (a: number, b: number, c: number) => `<triangle v1="${a}" v2="${b}" v3="${c}"/>`, points: string[] = [], faces: string[] = [];
  for (const o of [p.outline, ...(p.more ?? [])]) {
    const s = points.length, n = o.length;
    for (const z of [p.from, p.to]) for (const [x, y] of o) points.push(`<vertex x="${f(x)}" y="${f(y)}" z="${f(z)}"/>`);
    for (const [a, b, c] of triangulate(o)) faces.push(tri(s + a + n, s + b + n, s + c + n), tri(s + a, s + c, s + b));
    o.forEach((_, i) => { const j = (i + 1) % n; faces.push(tri(s + i, s + j, s + j + n), tri(s + i, s + j + n, s + i + n)); });
  }
  return `<mesh><vertices>${points.join("")}</vertices><triangles>${faces.join("")}</triangles></mesh>`;
}

export const lampTest = () => project("HeatBrush lamp test", lampParts());
export const brownTest = () => project("HeatBrush brown test", brownParts());

/** A plate as a slicer project. It holds shapes and ironing settings only: no printer, no filament and no G-code. */
export function project(title: string, parts: Part[], [x, y]: Point = [100, 100]): Uint8Array<ArrayBuffer> {
  const whole = parts.length + 1, day = { mtime: new Date(2026, 0, 1) };
  const model = `<?xml version="1.0" encoding="UTF-8"?>
<model unit="millimeter" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02" xmlns:BambuStudio="http://schemas.bambulab.com/package/2021">
 <metadata name="Application">BambuStudio-01.10.00.00</metadata>
 <metadata name="BambuStudio:3mfVersion">1</metadata>
 <metadata name="Title">${title}</metadata>
 <resources>
${parts.map((p, i) => `  <object id="${i + 1}" type="model">${mesh(p)}</object>`).join("\n")}
  <object id="${whole}" type="model"><components>${parts.map((_, i) => `<component objectid="${i + 1}"/>`).join("")}</components></object>
 </resources>
 <build><item objectid="${whole}" transform="1 0 0 0 1 0 0 0 1 ${x} ${y} 0" printable="1"/></build>
</model>
`;
  const entry = (k: string, v: string) => `<metadata key="${k}" value="${xml(v)}"/>`;
  const settings = `<?xml version="1.0" encoding="UTF-8"?>
<config>
 <object id="${whole}">
  ${entry("name", title)}
  ${Object.entries({ extruder: "1", ironing_type: "no ironing", layer_height: "0.2", wall_loops: "2", top_shell_layers: "5", top_surface_pattern: "monotonicline" }).map(([k, v]) => entry(k, v)).join("\n  ")}
${parts.map((p, i) => `  <part id="${i + 1}" subtype="${p.kind}">${entry("name", p.name)}${Object.entries(p.settings).map(([k, v]) => entry(k, v)).join("")}</part>`).join("\n")}
 </object>
</config>
`;
  const files: Zippable = {
    "[Content_Types].xml": [strToU8(`<?xml version="1.0" encoding="UTF-8"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/></Types>`), day],
    "_rels/.rels": [strToU8(`<?xml version="1.0" encoding="UTF-8"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel-1" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>`), day],
    "3D/3dmodel.model": [strToU8(model), day],
    "Metadata/model_settings.config": [strToU8(settings), day],
  };
  return zipSync(files, { level: 9 });
}
