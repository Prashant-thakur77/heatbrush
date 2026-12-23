import { BLOCK_START } from "./u1";
import { distanceTo, makeGrid, type Grid } from "./grid";
import { pieces } from "./pieces";

/** A sliced file we will not touch, with a reason the user can act on. */
export class RefusedFile extends Error {}

/** Tallest print that leaves room to lift the head, and the smallest flat face worth brushing, mm */
export const TALLEST = 262, SMALLEST_FACE = 10;

/** Something to know before printing. With `only`, it matters for burning or for shine alone. */
export interface Note { text: string; only?: "burn" | "shine" }

export interface SlicedPrint {
  lines: string[];
  /** Height of the finished top face, mm */
  topZ: number;
  /** Head that finishes the print (0-3) */
  tool: number;
  toolsUsed: number[];
  nozzleTemp: number;
  bedTemp: number;
  filament: string;
  /** Nozzle moves of the top face are drawn here: 1 = printed, 0 = air */
  mask: Grid;
  /** The brush block goes before this line */
  insertAt: number;
  /** What each head is heated to just before insertAt, °C. Heads that wait their turn are kept warm. */
  heats: number[];
  /** Objects the printer can skip by name, with their outline on the bed */
  objects: { name: string; outline: [number, number][] }[];
  /** Machine state just before insertAt */
  state: { x: number; y: number; z: number; feed: number; accel: number; relativeE: boolean };
  warnings: Note[];
}

const NOT_THE_PART = /^(Prime tower|Skirt|Brim|Support|Support interface|Support transition|Custom|Undefined)$/i;
const WORD = /([A-Za-z])\s*(-?\d*\.?\d+)/g;

/** Reads `G1 X1 Y2` into { G: 1, X: 1, Y: 2 }. */
export function words(line: string): Record<string, number> {
  const out: Record<string, number> = {};
  const code = line.split(";", 1)[0];
  for (const m of code.matchAll(WORD)) out[m[1].toUpperCase()] = Number(m[2]);
  return out;
}

const setting = (lines: string[], key: string): string | undefined => {
  const prefix = `; ${key} = `;
  for (let i = lines.length - 1; i >= 0; i--) if (lines[i].startsWith(prefix)) return lines[i].slice(prefix.length).trim();
  return undefined;
};

interface Stroke { x1: number; y1: number; x2: number; y2: number; width: number }

export function readSliced(text: string): SlicedPrint {
  const lines = text.split(/\r?\n/);
  if (lines.some((l) => l.startsWith(BLOCK_START))) throw new RefusedFile("This file already has a HeatBrush block. Use the file straight from the slicer.");
  if (!/Snapmaker U1/i.test(setting(lines, "printer_model") ?? setting(lines, "printer_settings_id") ?? "")) {
    throw new RefusedFile("This is not a Snapmaker U1 file. Choose the U1 in Snapmaker Orca and slice again.");
  }
  if (/by object/i.test(setting(lines, "print_sequence") ?? "")) {
    throw new RefusedFile("This file prints objects one by one. Set the print sequence to “By layer” and slice again.");
  }
  let printEnd = -1;
  for (let i = lines.length - 1; i >= 0; i--) if (/^PRINT_END\b/.test(lines[i])) { printEnd = i; break; }
  if (printEnd < 0) throw new RefusedFile("No end sequence found, so there is no safe place to add the brush.");

  let x = 0, y = 0, z = 0, e = 0, feed = 0, accel = 10000;
  let absolute = true, relativeE = true, tool = 0;
  let type = "Custom", width = 0.42;
  let printing = false;
  let topZ = -Infinity, topTool = 0, lastExtrusion = -1;
  let top: Stroke[] = [], base: Stroke[] = [], baseZ = 0;
  const temps = [0, 0, 0, 0], now = [0, 0, 0, 0];
  let heats = now;
  const objects: SlicedPrint["objects"] = [];
  const used = new Set<number>();
  let state: SlicedPrint["state"] | undefined;
  let insertAt = -1;

  for (let i = 0; i < printEnd; i++) {
    const line = lines[i];
    if (line.startsWith(";")) {
      if (line.startsWith(";TYPE:")) {
        type = line.slice(6).trim();
        if (type === "Custom" && printing) { insertAt = i; heats = [...now]; state = { x, y, z, feed, accel, relativeE }; }
      } else if (line.startsWith(";WIDTH:")) width = Number(line.slice(7)) || width;
      else if (line.startsWith(";LAYER_CHANGE")) printing = true;
      continue;
    }
    const c = line.trimStart();
    if (!c) continue;
    if (/^G[0123]\b/i.test(c)) {
      const w = words(c);
      const nx = w.X === undefined ? x : absolute ? w.X : x + w.X;
      const ny = w.Y === undefined ? y : absolute ? w.Y : y + w.Y;
      const nz = w.Z === undefined ? z : absolute ? w.Z : z + w.Z;
      if (w.F !== undefined) feed = w.F;
      let pushed = 0;
      if (w.E !== undefined) { pushed = relativeE ? w.E : w.E - e; e = relativeE ? e + w.E : w.E; }
      if (pushed > 0 && (nx !== x || ny !== y) && printing) {
        lastExtrusion = i;
        used.add(tool);
        if (!NOT_THE_PART.test(type)) {
          if (nz > topZ + 1e-4) { if (topZ === -Infinity) { baseZ = nz; base = top = []; } else top = []; topZ = nz; }
          if (Math.abs(nz - topZ) < 1e-4) {
            topTool = tool;
            if (w.G >= 2) top.push(...flattenArc(x, y, nx, ny, w.I ?? 0, w.J ?? 0, w.G === 2, width));
            else top.push({ x1: x, y1: y, x2: nx, y2: ny, width });
          }
        }
      }
      x = nx; y = ny; z = nz;
    } else if (/^G90\b/i.test(c)) absolute = true;
    else if (/^G91\b/i.test(c)) absolute = false;
    else if (/^M82\b/i.test(c)) relativeE = false;
    else if (/^M83\b/i.test(c)) relativeE = true;
    else if (/^G92\b/i.test(c)) { const w = words(c); if (w.E !== undefined) e = w.E; }
    else if (/^T\d+\s*(;|$)/i.test(c)) tool = Number(/\d+/.exec(c)![0]);
    else if (/^M10[49]\b/i.test(c)) {
      const w = words(c);
      const t = w.T ?? tool;
      if (w.S > 0 && t < 4) temps[t] = w.S;
      if (w.S >= 0 && t < 4) now[t] = w.S;
    } else if (c.startsWith("EXCLUDE_OBJECT_DEFINE")) {
      const name = /\bNAME=(\S+)/.exec(c)?.[1], points = /\bPOLYGON=(\[\S*\])/.exec(c)?.[1];
      if (name) { let outline: [number, number][] = []; try { outline = JSON.parse(points ?? "[]") as [number, number][]; } catch { /* a name is enough when there is one object */ } objects.push({ name, outline }); }
    } else if (/^SET_VELOCITY_LIMIT\b/i.test(c)) {
      const m = /\bACCEL=(\d+(?:\.\d+)?)/i.exec(c);
      if (m) accel = Number(m[1]);
    } else if (/^M204\b/i.test(c)) { const w = words(c); accel = w.S ?? w.P ?? accel; }
  }

  if (!top.length) throw new RefusedFile("No printed top face found in this file.");
  if (insertAt < lastExtrusion || !state) throw new RefusedFile("The end of this file does not look like a stock U1 file, so there is no safe place to add the brush.");
  if (used.has(3)) throw new RefusedFile("This print already uses head 4. Keep head 4 empty for the brush and slice again.");
  if ([...used].some((t) => t > 3)) throw new RefusedFile("This print uses more than four filaments. Use heads 1 to 3 only.");
  if (topZ > TALLEST) throw new RefusedFile(`This print is taller than ${TALLEST} mm, so there is no room to lift the head.`);

  const mask = drawMask(top);
  const depth = distanceTo(mask, (v) => v === 0);
  let deepest = 0;
  for (const d of depth) if (d > deepest) deepest = d;
  if (deepest < SMALLEST_FACE / 2) throw new RefusedFile("The highest face of this print is too small or too narrow. The brush works on the highest face only, and needs a flat area of at least 10 x 10 mm there. A raised rim or a small knob above the plate also causes this.");

  const filament = (setting(lines, "filament_settings_id") ?? setting(lines, "filament_type") ?? "").split(";")[topTool]?.replace(/"/g, "").trim() ?? "";
  return {
    lines, topZ, tool: topTool, toolsUsed: [...used].sort(), nozzleTemp: temps[topTool] || 210,
    bedTemp: Number((setting(lines, "hot_plate_temp") ?? "").split(",")[0]) || 0,
    filament, mask, insertAt, heats, objects, state, warnings: [...lowerPlates(base, baseZ, topZ, mask), ...notes(lines, topTool, filament)],
  };
}

/** Thinnest solid skin under the top face that we trust under a 300 °C tip, mm. The stock 0.20 mm profile has 1 mm, the 0.12 mm one only 0.6. */
export const SKIN = 0.8;
/** The nozzle the lab data and the brush width belong to, mm */
export const NOZZLE = 0.4;

/** The notes that matter for this way of using the brush. */
export const notesFor = (all: Note[], kind: "burn" | "shine"): string[] => all.filter((n) => !n.only || n.only === kind).map((n) => n.text);

/** Plates that end below the highest face stay plain, and nobody wants to find that out from the print. */
function lowerPlates(base: Stroke[], baseZ: number, topZ: number, mask: Grid): Note[] {
  if (topZ - baseZ < 0.01) return [];
  const reached = (x: number, y: number) => { const i = Math.round((x - mask.x0) / mask.cell), j = Math.round((y - mask.y0) / mask.cell); return i >= 0 && j >= 0 && i < mask.w && j < mask.h && mask.data[j * mask.w + i] > 0; };
  const low = pieces(drawMask(base)).filter(({ mask: m }) => !m.data.some((v, n) => v > 0 && reached(m.x0 + (n % m.w) * m.cell, m.y0 + Math.floor(n / m.w) * m.cell))).length;
  return low ? [{ text: `${low === 1 ? "One part on this bed is" : `${low} parts on this bed are`} lower than the highest face and will stay plain. Put parts of different heights in separate prints.` }] : [];
}

function notes(lines: string[], head: number, filament: string): Note[] {
  const list = (key: string) => (setting(lines, key) ?? "").split(/[,;]/).map((v) => v.replace(/"/g, "").trim()), num = (key: string) => parseFloat(list(key)[0]);
  const out: Note[] = [], material = list("filament_type")[head] ?? "", nozzles = list("nozzle_diameter").map(Number), layers = num("top_shell_layers"), skin = Math.max(layers * num("layer_height"), layers > 0 ? num("top_shell_thickness") || 0 : 0);
  if (material && !/^PLA/i.test(material)) out.push({ text: `This file is for ${material}. The heats and speeds here are worked out for PLA only.` });
  if (nozzles[3] && nozzles[3] !== NOZZLE) out.push({ text: `This file is set up for ${nozzles[3]} mm nozzles. The brush is planned for a ${NOZZLE} mm nozzle in head 4, so check which one is in there.` });
  if (skin < SKIN - 0.001 && num("sparse_infill_density") < 100) out.push({ text: `There is only ${+skin.toFixed(2)} mm of solid plastic under the top face. The hot brush could sink in. Set at least ${SKIN} mm of top shell and slice again.` });
  if (list("ironing_type")[0] && list("ironing_type")[0] !== "no ironing") out.push({ text: "The top of this print is ironed, so it is smooth already and the shape may not stand out. Turn ironing off and slice again.", only: "shine" });
  if (!/wood/i.test(filament)) out.push({ only: "burn", text: `This file was sliced for ${filament || "an unnamed filament"}. It will not burn dark like wood-filled PLA. To polish a picture into ordinary PLA, use Shine.` });
  return out;
}

function flattenArc(x1: number, y1: number, x2: number, y2: number, i: number, j: number, clockwise: boolean, width: number): Stroke[] {
  const cx = x1 + i, cy = y1 + j, r = Math.hypot(i, j);
  const a0 = Math.atan2(y1 - cy, x1 - cx);
  let sweep = Math.atan2(y2 - cy, x2 - cx) - a0;
  if (clockwise && sweep >= 0) sweep -= 2 * Math.PI;
  if (!clockwise && sweep <= 0) sweep += 2 * Math.PI;
  const n = Math.max(1, Math.ceil((Math.abs(sweep) * r) / 0.2));
  const out: Stroke[] = [];
  let px = x1, py = y1;
  for (let k = 1; k <= n; k++) {
    const a = a0 + (sweep * k) / n;
    const qx = k === n ? x2 : cx + r * Math.cos(a);
    const qy = k === n ? y2 : cy + r * Math.sin(a);
    out.push({ x1: px, y1: py, x2: qx, y2: qy, width });
    px = qx; py = qy;
  }
  return out;
}

/** Draws the top-face lines, then closes gaps up to 0.6 mm so normal infill reads as solid. */
function drawMask(strokes: Stroke[]): Grid {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const s of strokes) {
    x0 = Math.min(x0, s.x1, s.x2); x1 = Math.max(x1, s.x1, s.x2);
    y0 = Math.min(y0, s.y1, s.y2); y1 = Math.max(y1, s.y1, s.y2);
  }
  const g = makeGrid(Math.floor(x0) - 2, Math.floor(y0) - 2, Math.ceil(x1) + 2, Math.ceil(y1) + 2, 0.2);
  for (const s of strokes) {
    const r = s.width / 2;
    const len = Math.hypot(s.x2 - s.x1, s.y2 - s.y1);
    const n = Math.max(1, Math.ceil(len / 0.1));
    const cells = Math.ceil(r / g.cell);
    for (let k = 0; k <= n; k++) {
      const px = s.x1 + ((s.x2 - s.x1) * k) / n;
      const py = s.y1 + ((s.y2 - s.y1) * k) / n;
      const ci = Math.round((px - g.x0) / g.cell);
      const cj = Math.round((py - g.y0) / g.cell);
      for (let j = cj - cells; j <= cj + cells; j++) for (let i = ci - cells; i <= ci + cells; i++) {
        if (i < 0 || j < 0 || i >= g.w || j >= g.h) continue;
        if (Math.hypot(g.x0 + i * g.cell - px, g.y0 + j * g.cell - py) <= r) g.data[j * g.w + i] = 1;
      }
    }
  }
  const grow = distanceTo(g, (v) => v === 1);
  for (let i = 0; i < g.data.length; i++) g.data[i] = grow[i] <= 0.3 ? 1 : 0;
  const shrink = distanceTo(g, (v) => v === 0);
  for (let i = 0; i < g.data.length; i++) g.data[i] = shrink[i] > 0.3 ? 1 : 0;
  return g;
}
