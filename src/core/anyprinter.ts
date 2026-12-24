import { strToU8, zipSync, type Zippable } from "fflate";
import { outline, triangulate } from "./plate";
import { SHINE } from "./shine";

/**
 * A small plate that any single-nozzle printer can make, to see for real whether an empty pass polishes PLA.
 * The slicer writes every move itself. The two hearts are ironed with no plastic at all, their rows a quarter turn apart.
 */
export const LAMP_TEST = { width: 80, depth: 40, thickness: 2, heart: 28, square: 9 } as const;

type Point = [number, number];
export type Part = { name: string; kind: "normal_part" | "modifier_part"; outline: Point[]; from: number; to: number; settings: Record<string, string> };

const NO_PLASTIC = { ironing_type: "top", ironing_flow: "0%", ironing_speed: String(SHINE.speed), ironing_spacing: String(SHINE.pitch), ironing_angle_fixed: "1" };

export function lampParts(): Part[] {
  const T = LAMP_TEST, box = (w: number, h: number): Point[] => [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]];
  const at = (p: Point[], x: number, y = 0): Point[] => p.map(([a, b]) => [a + x, b + y]);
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
  const n = p.outline.length, cut = triangulate(p.outline), tri = (a: number, b: number, c: number) => `<triangle v1="${a}" v2="${b}" v3="${c}"/>`;
  const points = [p.from, p.to].flatMap((z) => p.outline.map(([x, y]) => `<vertex x="${f(x)}" y="${f(y)}" z="${f(z)}"/>`));
  const faces = cut.flatMap(([a, b, c]) => [tri(a + n, b + n, c + n), tri(a, c, b)]);
  p.outline.forEach((_, i) => { const j = (i + 1) % n; faces.push(tri(i, j, j + n), tri(i, j + n, i + n)); });
  return `<mesh><vertices>${points.join("")}</vertices><triangles>${faces.join("")}</triangles></mesh>`;
}

/** The plate as a slicer project. It holds shapes and ironing settings only: no printer, no filament and no G-code. */
export function lampTest(): Uint8Array<ArrayBuffer> {
  const parts = lampParts(), whole = parts.length + 1, day = { mtime: new Date(2026, 0, 1) };
  const model = `<?xml version="1.0" encoding="UTF-8"?>
<model unit="millimeter" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02" xmlns:BambuStudio="http://schemas.bambulab.com/package/2021">
 <metadata name="Application">BambuStudio-01.10.00.00</metadata>
 <metadata name="BambuStudio:3mfVersion">1</metadata>
 <metadata name="Title">HeatBrush lamp test</metadata>
 <resources>
${parts.map((p, i) => `  <object id="${i + 1}" type="model">${mesh(p)}</object>`).join("\n")}
  <object id="${whole}" type="model"><components>${parts.map((_, i) => `<component objectid="${i + 1}"/>`).join("")}</components></object>
 </resources>
 <build><item objectid="${whole}" transform="1 0 0 0 1 0 0 0 1 100 100 0" printable="1"/></build>
</model>
`;
  const entry = (k: string, v: string) => `<metadata key="${k}" value="${xml(v)}"/>`;
  const settings = `<?xml version="1.0" encoding="UTF-8"?>
<config>
 <object id="${whole}">
  ${entry("name", "HeatBrush lamp test")}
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
