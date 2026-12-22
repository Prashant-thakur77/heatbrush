/** Parts and slicer settings a U1 owner might bring, and what HeatBrush should do with each. Written down before the first run. */
type P = [number, number]; type V = [number, number, number]; export type Tri = [V, V, V];

const circle = (r: number, n = 96): P[] => Array.from({ length: n }, (_, i): P => [r * Math.cos((2 * Math.PI * i) / n), r * Math.sin((2 * Math.PI * i) / n)]);
const rect = (w: number, h: number, x = 0, y = 0): P[] => [[x - w / 2, y - h / 2], [x + w / 2, y - h / 2], [x + w / 2, y + h / 2], [x - w / 2, y + h / 2]];
/** A solid between two outlines with the same number of points. */
function between(low: P[], high: P[], z0: number, z1: number): Tri[] {
  const mid = (p: P[]): P => [p.reduce((s, q) => s + q[0], 0) / p.length, p.reduce((s, q) => s + q[1], 0) / p.length], a = mid(low), b = mid(high);
  return low.flatMap((p, i): Tri[] => {
    const j = (i + 1) % low.length, l0: V = [...p, z0], l1: V = [...low[j], z0], h0: V = [...high[i], z1], h1: V = [...high[j], z1];
    return [[l0, l1, h1], [l0, h1, h0], [[...a, z0], l1, l0], [[...b, z1], h0, h1]];
  });
}
const box = (w: number, h: number, z0: number, z1: number, x = 0, y = 0) => between(rect(w, h, x, y), rect(w, h, x, y), z0, z1);
function ring(R: number, r: number, z: number): Tri[] {
  const o = circle(R), n = circle(r);
  return o.flatMap((a, k): Tri[] => {
    const j = (k + 1) % o.length, b = o[j], c = n[j], d = n[k], at = (p: P, h: number): V => [...p, h];
    return [[at(a, 0), at(b, 0), at(b, z)], [at(a, 0), at(b, z), at(a, z)], [at(d, z), at(c, z), at(c, 0)], [at(d, z), at(c, 0), at(d, 0)], [at(a, z), at(b, z), at(c, z)], [at(a, z), at(c, z), at(d, z)], [at(a, 0), at(c, 0), at(b, 0)], [at(a, 0), at(d, 0), at(c, 0)]];
  });
}
const slope = (i: number) => (i * Math.PI) / 26;

export const parts: Record<string, () => Tri[]> = {
  plate: () => box(60, 60, 0, 3),
  "tall box": () => box(60, 40, 0, 40),
  ring: () => ring(40, 14, 4),
  "big plate": () => box(200, 200, 0, 2),
  "plate with a rim": () => [...box(70, 70, 0, 3), ...box(70, 4, 0, 6, 0, 33), ...box(70, 4, 0, 6, 0, -33), ...box(4, 70, 0, 6, 33), ...box(4, 70, 0, 6, -33)],
  step: () => [...box(80, 40, 0, 3), ...box(40, 30, 0, 8, 15)],
  strip: () => box(8, 60, 0, 3),
  post: () => box(9, 9, 0, 20),
  dome: () => Array.from({ length: 12 }, (_, i) => between(circle(30 * Math.cos(slope(i))), circle(30 * Math.cos(slope(i + 1))), 30 * Math.sin(slope(i)), 30 * Math.sin(slope(i + 1)))).flat(),
  cup: () => between(circle(32), circle(38), 0, 30),
  "two heights": () => [...box(50, 50, 0, 3, -40), ...box(50, 50, 0, 6, 40)],
  "three plates": () => [...box(50, 50, 0, 3, -30, -30), ...box(50, 50, 0, 3, 30, 30), ...box(30, 30, 0, 3, -30, 35)],
  wedge: () => [...between(rect(60, 40), rect(60, 40), 0, 3), ...between(rect(60, 40), [[-30, -20], [-29, -20], [-29, 20], [-30, 20]], 3, 20)],
};

export interface Case { name: string; part: string; profile: string; change: Record<string, string>; plastics: string[]; nozzle: string; expect: "accept" | "refuse" }
const WOOD = "Snapmaker PLA Wood", SNAP = "Snapmaker PLA SnapSpeed", PLAIN = "Generic PLA", SILK = "Generic PLA Silk";
export const cases: Case[] = [];
const add = (name: string, part = "plate", more: Partial<Case> = {}) => cases.push({ name, part, profile: "0.20mm Standard", change: {}, plastics: [WOOD], nozzle: "0.4", expect: "accept", ...more });
const change = (c: Record<string, string>, more: Partial<Case> = {}): Partial<Case> => ({ change: c, ...more });
const no = (c: Record<string, string> = {}, more: Partial<Case> = {}): Partial<Case> => ({ change: c, expect: "refuse", ...more });

for (const p of ["0.08mm Standard", "0.12mm Standard", "0.16mm Standard", "0.20mm High Quality", "0.24mm Standard", "0.28mm Standard"]) add(`profile ${p}`, "plate", { profile: p });
for (const p of ["monotonic", "rectilinear", "alignedrectilinear", "concentric", "hilbertcurve", "archimedeanchords", "octagramspiral"]) add(`top pattern ${p}`, "plate", change({ top_surface_pattern: p }));
for (const w of ["top", "topmost", "solid"]) add(`ironing: ${w}`, "plate", change({ ironing_type: w }));
add("Arachne walls", "plate", change({ wall_generator: "arachne" }));
add("five walls", "plate", change({ wall_loops: "5", only_one_wall_top: "0" }));
add("arc moves", "ring", change({ enable_arc_fitting: "1" }));
add("fuzzy skin", "plate", change({ fuzzy_skin: "external" }));
add("raft", "plate", change({ raft_layers: "2" }));
add("brim and skirt", "plate", change({ brim_type: "outer_only", brim_width: "8", skirt_loops: "3" }));
add("no brim", "plate", change({ brim_type: "no_brim" }));
add("outer wall first", "plate", change({ wall_sequence: "outer wall/inner wall", wall_infill_order: "outer wall/inner wall/infill" }));
add("supports", "cup", change({ enable_support: "1" }));
add("smooth timelapse", "plate", change({ timelapse_type: "1" }));
add("one top layer", "plate", change({ top_shell_layers: "1", top_shell_thickness: "0" }));
add("tall box, gyroid infill", "tall box", change({ sparse_infill_pattern: "gyroid" }));
add("ring with a hole", "ring");
add("plate 200 mm wide", "big plate");
add("plate with a raised block", "step");
add("two heights on one bed", "two heights");
add("three plates of two sizes", "three plates");
add("cup shape with a solid top", "cup");
add("SnapSpeed PLA", "plate", { plastics: [SNAP] });
add("generic PLA", "plate", { plastics: [PLAIN] });
add("silk PLA", "plate", { plastics: [SILK] });
add("two filaments", "plate", change({ solid_infill_filament: "2", wall_filament: "1" }, { plastics: [SNAP, WOOD] }));
add("three filaments, top from head 3", "tall box", change({ solid_infill_filament: "3", wall_filament: "1", sparse_infill_filament: "2" }, { plastics: [SNAP, PLAIN, WOOD] }));
for (const [nozzle, profile] of [["0.2", "0.10mm High Quality"], ["0.6", "0.30mm Standard"], ["0.8", "0.40mm Standard"]]) add(`${nozzle} mm nozzles`, "plate", { nozzle, profile, plastics: [PLAIN] });
add("raised rim round the plate", "plate with a rim", no());
add("narrow strip", "strip", no());
add("small post", "post", no());
add("vase mode", "cup", no({ spiral_mode: "1", wall_loops: "1", top_shell_layers: "0", sparse_infill_density: "0%" }));
add("wedge", "wedge", no());
add("dome", "dome", no());
add("one object at a time", "two heights", no({ print_sequence: "by object" }));
add("head 4 used for the print", "plate", no({ solid_infill_filament: "4", wall_filament: "1" }, { plastics: [SNAP, PLAIN, SNAP, WOOD] }));
