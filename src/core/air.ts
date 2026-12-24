import { brushBlock } from "./block";
import { readSliced, type SlicedPrint } from "./gcode";
import type { Plan } from "./plan";
import { BLOCK_END, BLOCK_START, BRUSH_HEAD, U1 } from "./u1";

/** Gap between the print and the nozzle in a rehearsal, mm */
export const AIR_GAP = 5;

const HEATS_BRUSH = new RegExp(`^M10[49] S[1-9]\\d* T${BRUSH_HEAD} A0$`);
const lift = (line: string, by: number) => line.replace(/^(G1 .*?\bZ)([\d.]+)/, (_, a: string, z: string) => a + String(Math.round((Number(z) + by) * 1000) / 1000));

/**
 * The same brush step with the danger taken out: head 4 stays cold and draws in the air.
 * It shows on a real U1 that the printer takes the file, swaps heads once, follows the picture and swaps back.
 */
export function rehearse(print: SlicedPrint, plan: Plan, version: string): string {
  const deepest = Math.min(0, plan.settings.trim, ...(plan.heights ?? [])), block = brushBlock(print, plan, version), back = block.indexOf("; brushing done");
  const quiet = block.flatMap((line, i): string[] => {
    if (HEATS_BRUSH.test(line) || line.startsWith("G4 ") || (line === "ROUGHLY_CLEAN_NOZZLE" && i < back)) return [];
    if (line.startsWith("; HeatBrush ")) return [`; HeatBrush ${version}. A rehearsal: head ${BRUSH_HEAD + 1} stays cold and ${AIR_GAP} mm above the print. Stay with the printer.`];
    if (i > 1 && line.startsWith("; ") && i < block.indexOf("G90")) return [];
    return [lift(line, AIR_GAP - deepest)];
  });
  return [...print.lines.slice(0, print.insertAt), ...quiet, ...print.lines.slice(print.insertAt)].join("\n");
}

/** Reads a rehearsal from its text alone. An empty list means that nothing in it can heat head 4 or reach the print. */
export function checkRehearsal(text: string, sliced: string): string[] {
  const lines = text.split(/\r?\n/), a = lines.indexOf(BLOCK_START), z = lines.indexOf(BLOCK_END), wrong: string[] = [];
  if (a < 0 || z < a || lines.lastIndexOf(BLOCK_START) !== a) return ["The file has no single brush step."];
  if ([...lines.slice(0, a), ...lines.slice(z + 1)].join("\n") !== sliced.split(/\r?\n/).join("\n")) wrong.push("Lines of the sliced file were changed.");
  const top = readSliced(sliced).topZ, block = lines.slice(a, z), out = block.indexOf(`T${BRUSH_HEAD} A0`), back = block.findIndex((l, i) => i > out && /^T[0-2]$/.test(l));
  if (out < 0 || back < 0) wrong.push("The heads do not swap out and back.");
  if (block.some((l) => /^M10[49]/.test(l) && l.includes(`T${BRUSH_HEAD}`) && !l.startsWith("M104 S0 "))) wrong.push("Head 4 is heated.");
  if (block.some((l) => /^G\d[^;]*E/i.test(l))) wrong.push("A move pushes filament.");
  let known = false;
  for (const [i, l] of block.entries()) {
    if (!/^G[0-3]\b/.test(l)) continue;
    const at = (k: string) => { const m = new RegExp(`${k}(-?[\\d.]+)`).exec(l); return m ? Number(m[1]) : undefined; }, h = at("Z"), x = at("X"), y = at("Y");
    if (h !== undefined) { known = true; if (h < top + AIR_GAP - 1e-6) { wrong.push(`Line ${a + i + 1} comes closer than ${AIR_GAP} mm to the print.`); break; } }
    else if (!known) { wrong.push("The first move does not lift the head."); break; }
    if ((x !== undefined && (x < U1.travel.x[0] || x > U1.travel.x[1])) || (y !== undefined && (y < U1.travel.y[0] || y > U1.travel.y[1]))) { wrong.push(`Line ${a + i + 1} leaves the U1's reach.`); break; }
  }
  return wrong;
}
