import { loadProfile, type SavedProfile } from "../core/calibrate";
import { publishedProfile, type Profile } from "../core/heat";
import { ask } from "./ask";
import plaque from "../../tests/fixtures/plaque-70.gcode?url";
import type { PlateInfo } from "./worker";

const KEY = "heatbrush-profile";
const watchers = new Set<() => void>();
let saved: SavedProfile | undefined;
try { const t = localStorage.getItem(KEY); if (t) { saved = JSON.parse(t) as SavedProfile; loadProfile(saved); } } catch { saved = undefined; }

export const profile = {
  get saved(): SavedProfile | undefined { return saved; },
  get curve(): Profile { return saved ? loadProfile(saved) : publishedProfile; },
  set(p?: SavedProfile): void {
    saved = p;
    try { if (p) localStorage.setItem(KEY, JSON.stringify(p)); else localStorage.removeItem(KEY); } catch { /* private window: keep it for this visit only */ }
    for (const w of watchers) w();
  },
  watch(f: () => void): void { watchers.add(f); },
};

export async function getText(url: string): Promise<string> {
  const r = await fetch(url);
  if (!r.ok) throw new Error("The sample could not be loaded. Check your connection and try again.");
  return r.text();
}

export async function samplePlate(peek = false): Promise<PlateInfo> { return ask("sliced", { text: await getText(plaque), peek }); }
