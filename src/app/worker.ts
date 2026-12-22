import { burn, centre, VERSION } from "../core/job";
import { readSliced, type SlicedPrint } from "../core/gcode";
import type { Picture, PictureSettings } from "../core/image";
import type { BrushSettings } from "../core/plan";
import { checkFile, type SafetyReport } from "../core/safety";
import { strokesFromFile, type WrittenStrokes } from "../core/readback";
import { publishedProfile } from "../core/heat";
import { loadProfile, readTestPhoto, type Point, type Reading, type SavedProfile } from "../core/calibrate";
import { planTestPlate } from "../core/testplate";
import { writeBrushed } from "../core/block";
import type { Grid } from "../core/grid";

export interface PlateInfo { topZ: number; tool: number; filament: string; nozzleTemp: number; warnings: string[]; mask: Grid; x: number; y: number; width: number; height: number }
export interface BurnResult { output: string; strokes: WrittenStrokes; want: Grid; darkest: number; contactMm: number; safety: SafetyReport }
export type Ask =
  | { id: number; kind: "sliced"; text: string; /** Only look: keep the file that is loaded now */ peek?: boolean }
  | { id: number; kind: "burn"; picture: Picture; look: Partial<PictureSettings>; brush: Partial<Omit<BrushSettings, "profile">>; profile?: SavedProfile }
  | { id: number; kind: "test-plate"; text: string; temp: number }
  | { id: number; kind: "photo"; photo: Picture; corners: Point[] };
export type Answer = { id: number; ok: true; value: PlateInfo | BurnResult | Reading } | { id: number; ok: false; message: string };

let print: SlicedPrint | undefined;
let source = "";

const info = (p: SlicedPrint): PlateInfo => ({ topZ: p.topZ, tool: p.tool, filament: p.filament, nozzleTemp: p.nozzleTemp, warnings: p.warnings, mask: p.mask, ...centre(p.mask) });

function handle(ask: Ask): PlateInfo | BurnResult | Reading {
  switch (ask.kind) {
    case "sliced": { const p = readSliced(ask.text); if (!ask.peek) { print = p; source = ask.text; } return info(p); }
    case "burn": {
      if (!print) throw new Error("Add a sliced file first.");
      const job = burn(ask.picture, print, ask.look, { ...ask.brush, profile: ask.profile ? loadProfile(ask.profile) : publishedProfile });
      return { output: job.output, strokes: strokesFromFile(job.output), want: job.want, darkest: job.plan.darkest, contactMm: job.plan.contactMm, safety: checkFile(job.output, source) };
    }
    case "test-plate": {
      const p = readSliced(ask.text), plan = planTestPlate(p, { temp: ask.temp });
      const output = writeBrushed(p, plan, VERSION);
      return { output, strokes: strokesFromFile(output), want: p.mask, darkest: plan.darkest, contactMm: plan.contactMm, safety: checkFile(output, ask.text) };
    }
    case "photo": return readTestPhoto(ask.photo, ask.corners);
  }
}

self.onmessage = (e: MessageEvent<Ask>) => {
  let answer: Answer;
  try { answer = { id: e.data.id, ok: true, value: handle(e.data) }; } catch (err) { answer = { id: e.data.id, ok: false, message: (err as Error).message }; }
  self.postMessage(answer);
};
