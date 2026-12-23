import { loadProfile, type SavedProfile } from "./calibrate";
import { deltaE, rgbToLab, type RGB } from "./colour";
import { overlapGain, publishedProfile, rate } from "./heat";

/** Where a shared profile comes from. Only shared files need it. */
export interface About {
  brand: string; product: string; colour: string;
  /** Firmware on the U1 that printed the plate */
  firmware: string;
  /** Day the plate was printed, 2026-12-31 */
  printed: string;
  /** Photo of the plate, next to the profile */
  photo: string;
  /** Name to show, only if the person wants one */
  by?: string; notes?: string;
}
export type SharedProfile = SavedProfile & { about: About };
export interface ProfileIndex { kind: "heatbrush-profile-index"; profiles: { file: string; name: string; brand: string; product: string; colour: string; temp: number }[] }

type Loose = Record<string, unknown>;
const isObject = (v: unknown): v is Loose => typeof v === "object" && v !== null && !Array.isArray(v);
const between = (v: unknown, a: number, b: number) => typeof v === "number" && v >= a && v <= b;
const isRgb = (v: unknown): v is RGB => Array.isArray(v) && v.length === 3 && v.every((c) => Number.isInteger(c) && c >= 0 && c <= 255);
const isText = (v: unknown, most: number): v is string => typeof v === "string" && v.trim().length > 0 && v.length <= most;
const isDay = (v: unknown) => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v)) && new Date(v).toISOString().startsWith(v);

/** The form of the file: the same rules as profiles/schema.json, in words someone can act on. */
export function formProblems(p: unknown): string[] {
  if (!isObject(p) || p.kind !== "heatbrush-profile") return ["This is not a HeatBrush profile. Save one from the Test plate page."];
  const out: string[] = [], say = (ok: boolean, text: string) => { if (!ok) out.push(text); };
  say(isText(p.name, 80), "name: write the brand and the filament, up to 80 letters.");
  say(between(p.temp, 200, 300), "temp: the brush heat of the test plate, 200 to 300 °C.");
  say(between(p.pitch, 0.3, 0.8), "pitch: the space between rows, 0.3 to 0.8 mm. The test plate uses 0.4.");
  say(p.trim === undefined || between(p.trim, -0.1, 0.1), "trim: the brush height may move by at most 0.1 mm.");
  say(isRgb(p.bare), "bare: the colour of bare wood as three whole numbers from 0 to 255.");
  if (!Array.isArray(p.points) || p.points.length < 3 || p.points.length > 20) out.push("points: give 3 to 20 patches.");
  else p.points.forEach((q: unknown, i) => {
    if (!isObject(q)) { out.push(`points, patch ${i + 1}: this is not a patch.`); return; }
    say(between(q.speed, 1, 60), `points, patch ${i + 1}: speed must be 1 to 60 mm/s.`);
    say(between(q.deltaE, 0, 120), `points, patch ${i + 1}: deltaE, the change in colour, must be 0 to 120.`);
    say(isRgb(q.rgb), `points, patch ${i + 1}: rgb must be three whole numbers from 0 to 255.`);
  });
  if (p.about !== undefined) {
    if (!isObject(p.about)) out.push("about: this must hold brand, product, colour, firmware, printed and photo.");
    else {
      const a = p.about;
      for (const [k, what] of [["brand", "who makes the filament"], ["product", "the name on the spool"], ["colour", "the colour on the spool"], ["firmware", "the U1's firmware version"]] as const) say(isText(a[k], 80), `about, ${k}: write ${what}.`);
      say(isDay(a.printed), "about, printed: the day of the print, like 2026-12-31.");
      say(typeof a.photo === "string" && /^[a-z0-9][a-z0-9-]*\.(jpg|jpeg|png|webp)$/.test(a.photo), "about, photo: the photo's file name in small letters, like brand-name.jpg.");
      say(a.by === undefined || isText(a.by, 80), "about, by: a name to show, or leave it out.");
      say(a.notes === undefined || isText(a.notes, 600), "about, notes: up to 600 letters, or leave it out.");
    }
  }
  return out;
}

/** Everything wrong with a profile. A shared one has to come from a real plate, so it is looked at harder. */
export function profileProblems(p: unknown, shared = false): string[] {
  const form = formProblems(p);
  if (form.length) return form;
  const q = p as SavedProfile & { about?: About }, out: string[] = [];
  const speeds = q.points.map((x) => x.speed);
  if (new Set(speeds).size !== speeds.length) out.push("points: two patches have the same speed.");
  q.points.forEach((x, i) => { const seen = deltaE(rgbToLab(x.rgb), rgbToLab(q.bare)); if (Math.abs(seen - x.deltaE) > 3) out.push(`points, patch ${i + 1}: its colour is ${seen.toFixed(1)} away from bare wood, but deltaE says ${x.deltaE}.`); });
  try { loadProfile(q); } catch (e) { out.push((e as Error).message); }
  if (!shared) return out;
  if (!q.about) out.push("about: a shared profile says which filament it is, when it was printed and where the photo is.");
  if (q.trim) out.push("trim: set it to 0. The brush height belongs to your printer.");
  if (/practice photo|published data/i.test(q.name)) out.push("name: practice photos and predictions do not belong in the shared list.");
  const k = rate(q.temp) * overlapGain(q.pitch), off = q.points.map((x) => Math.abs(x.deltaE - publishedProfile.shade(k / x.speed) * publishedProfile.maxDeltaE));
  if (off.every((d) => d < 0.5)) out.push("points: every shade matches HeatBrush's own prediction. A real plate never does, so this looks like a computed file.");
  return out;
}
