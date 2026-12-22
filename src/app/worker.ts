import { centre, make, VERSION } from "../core/job";
import { isSet, pieces } from "../core/pieces";
import { planShineTest, shineTemp, type ShineSettings } from "../core/shine";
import { readSliced, type Note, type SlicedPrint } from "../core/gcode";
import type { Picture, PictureSettings } from "../core/image";
import type { BrushSettings } from "../core/plan";
import { checkFile, type SafetyReport } from "../core/safety";
import { strokesFromFile, type WrittenStrokes } from "../core/readback";
import { publishedProfile } from "../core/heat";
import { loadProfile, readTestPhoto, type Point, type Reading, type SavedProfile } from "../core/calibrate";
import { planTestPlate } from "../core/testplate";
import { writeBrushed } from "../core/block";
import type { Grid } from "../core/grid";
import { woodGrain } from "../core/grain";
import { broken } from "../core/broken";

export interface PlateInfo { topZ: number; tool: number; filament: string; nozzleTemp: number; warnings: Note[]; mask: Grid; grain: Float32Array; x: number; y: number; width: number; height: number; /** Plates in a set, or 1 */ plates: number; /** Size of one plate */ each: { width: number; height: number }; shineTemp: number }
export interface BurnResult { output: string; strokes: WrittenStrokes; want: Grid; darkest: number; contactMm: number; safety: SafetyReport }
/** What the check said about a good file with one thing broken in it */
export interface BreakResult { safety: SafetyReport; line: number; was: string; now: string }
export type Ask =
  | { id: number; kind: "sliced"; text: string; /** Only look: keep the file that is loaded now */ peek?: boolean }
  | { id: number; kind: "burn"; pictures: Picture[]; /** Polish ordinary PLA instead of burning wood */ shine?: Partial<ShineSettings>; /** Shine only: a second picture on the same plate */ second?: Picture; look: Partial<PictureSettings>; brush: Partial<Omit<BrushSettings, "profile">>; profile?: SavedProfile }
  | { id: number; kind: "test-plate"; text: string; temp?: number; shine?: boolean }
  | { id: number; kind: "break"; good: string; sliced: string; name: string }
  | { id: number; kind: "photo"; photo: Picture; corners: Point[] };
export type Answer = { id: number; ok: true; value: PlateInfo | BurnResult | Reading | BreakResult } | { id: number; ok: false; message: string };

let print: SlicedPrint | undefined;
let source = "";

const info = (p: SlicedPrint): PlateInfo => { const all = pieces(p.mask), set = isSet(all), c = centre(p.mask), one = set ? all[0] : c; return { plates: set ? all.length : 1, each: { width: one.width, height: one.height }, shineTemp: shineTemp(p), topZ: p.topZ, tool: p.tool, filament: p.filament, nozzleTemp: p.nozzleTemp, warnings: p.warnings, mask: p.mask, grain: woodGrain(p.mask), ...c }; };

function handle(ask: Ask): PlateInfo | BurnResult | Reading | BreakResult {
  switch (ask.kind) {
    case "sliced": { const p = readSliced(ask.text); if (!ask.peek) { print = p; source = ask.text; } return info(p); }
    case "burn": {
      if (!print) throw new Error("Add a sliced file first.");
      const job = make(ask.pictures, print, ask.look, ask.shine ? { shine: true, brush: ask.shine, second: ask.second } : { brush: { ...ask.brush, profile: ask.profile ? loadProfile(ask.profile) : publishedProfile } });
      return { output: job.output, strokes: strokesFromFile(job.output), want: job.want, darkest: job.plan.darkest, contactMm: job.plan.contactMm, safety: checkFile(job.output, source) };
    }
    case "test-plate": {
      const p = readSliced(ask.text), plan = ask.shine ? planShineTest(p, ask.temp) : planTestPlate(p, { temp: ask.temp ?? 300 });
      const output = writeBrushed(p, plan, VERSION);
      return { output, strokes: strokesFromFile(output), want: p.mask, darkest: plan.darkest, contactMm: plan.contactMm, safety: checkFile(output, ask.text) };
    }
    case "break": {
      const bad = broken(ask.good).find((b) => b.name === ask.name)!, a = ask.good.split("\n"), b = bad.text.split("\n");
      const at = b.findIndex((l, i) => l !== a[i]);
      return { safety: checkFile(bad.text, ask.sliced), line: at + 1, was: a[at], now: b[at] };
    }
    case "photo": return readTestPhoto(ask.photo, ask.corners);
  }
}

self.onmessage = (e: MessageEvent<Ask>) => {
  let answer: Answer;
  try { answer = { id: e.data.id, ok: true, value: handle(e.data) }; } catch (err) { answer = { id: e.data.id, ok: false, message: (err as Error).message }; }
  self.postMessage(answer);
};
