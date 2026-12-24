import { loadProfile, type SavedProfile } from "../core/calibrate";
import { publishedProfile, type Profile } from "../core/heat";
import { ask } from "./ask";
import plaque from "../../tests/fixtures/plaque-70.gcode?url";
import tags from "../../tests/fixtures/tags-60-x6.gcode?url";
import plainPlaque from "../../tests/fixtures/pla-plaque-70.gcode?url";
import plainTags from "../../tests/fixtures/pla-tags-60-x6.gcode?url";
import type { PlateInfo } from "./worker";

const KEY = "heatbrush-profile";
const watchers = new Set<() => void>();
let saved: SavedProfile | undefined;
try { const t = localStorage.getItem(KEY); if (t) { saved = JSON.parse(t) as SavedProfile; loadProfile(saved); } } catch { saved = undefined; }

/** Shades that came with an opened project. They stand in for the visitor's own until they go back or leave, and are never stored. */
let guest: { shades?: SavedProfile } | undefined;

export const profile = {
  get saved(): SavedProfile | undefined { return guest ? guest.shades : saved; },
  /** An opened project decides the shades, and the visitor has other ones */
  get setAside(): boolean { return !!guest; },
  get curve(): Profile { const p = profile.saved; return p ? loadProfile(p) : publishedProfile; },
  borrow(p?: SavedProfile): void { guest = JSON.stringify(p) === JSON.stringify(saved) ? undefined : { shades: p }; for (const w of watchers) w(); },
  giveBack(): void { guest = undefined; for (const w of watchers) w(); },
  set(p?: SavedProfile): void {
    guest = undefined; saved = p;
    try { if (p) localStorage.setItem(KEY, JSON.stringify(p)); else localStorage.removeItem(KEY); } catch { /* private window: keep it for this visit only */ }
    for (const w of watchers) w();
  },
  watch(f: () => void): void { watchers.add(f); },
};

/** The patch that came out shiniest on the visitor's own shine test */
export interface BestShine { speed: number; trim: number }
const SHINE_KEY = "heatbrush-shine";
export const bestShine = {
  get(): BestShine | undefined { try { const b = JSON.parse(localStorage.getItem(SHINE_KEY) ?? "null") as BestShine | null; return b && b.speed >= 5 && b.speed <= 60 && Math.abs(b.trim) <= 0.1 ? b : undefined; } catch { return undefined; } },
  set(b: BestShine): void { try { localStorage.setItem(SHINE_KEY, JSON.stringify(b)); } catch { /* private window */ } },
};

export async function getText(url: string): Promise<string> {
  return (await getSample(url)).text();
}
export async function getSample(url: string): Promise<Response> {
  const r = await fetch(url).catch(() => undefined);
  if (!r?.ok) throw new Error("The sample could not be loaded. Check your connection and try again.");
  return r;
}

export async function samplePlate(peek = false): Promise<PlateInfo> { return ask("sliced", { text: await getText(plaque), peek }); }

/** Sliced samples: one plaque or six tags, in wood or ordinary PLA */
export const sample = (set: boolean, shine: boolean): Promise<string> => getText(shine ? (set ? plainTags : plainPlaque) : set ? tags : plaque);
