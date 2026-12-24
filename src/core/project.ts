import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { loadProfile, type SavedProfile } from "./calibrate";
import { FILAMENTS } from "./gloss";
import type { Picture, PictureSettings } from "./image";
import { VERSION, type Finish } from "./job";
import { publishedProfile } from "./heat";
import { crc32, readPng, writePng } from "./png";
import { formProblems } from "./profile";

/** The sliders of the tool with their ends, and its switches. Named like the inputs on the page. */
export const SLIDERS = {
  size: [15, 335], left: [-60, 60], up: [-60, 60], brightness: [-100, 100], contrast: [-100, 100],
  temp: [240, 300], slowest: [1, 5], pitch: [0.3, 0.8], trim: [-0.1, 0.1],
  "shine-temp": [200, 260], "shine-speed": [10, 45], "shine-trim": [-0.1, 0.1],
} as const;
export const SWITCHES = ["line", "even", "sharpen", "invert", "oval", "fade"] as const;
export type Settings = Record<keyof typeof SLIDERS, number> & Record<(typeof SWITCHES)[number], boolean>;

/** Everything the tool needs to make the same print file again. */
export interface Project {
  finish: "wood" | "shine";
  /** Filament colour in the preview of a shiny plate */
  colour: string;
  /** Names the downloads */
  name: string;
  pictures: Picture[];
  second?: { name: string; picture: Picture };
  /** Squares along one side of a QR code, or 0 */
  squares: number;
  /** Drawn by hand, so the picture already has its shades */
  drawing: boolean;
  /** What a link to this plate says, when it can have one */
  about?: Record<string, string>;
  settings: Settings;
  plate: { name: string; sliced: string };
  /** Own shades. Left out when the published data was used. */
  profile?: SavedProfile;
}

/** The planner's view of the settings. The page and a reopened project both go through here. */
export const lookOf = (s: Settings, shiny: boolean): Partial<PictureSettings> => ({
  size: s.size, cx: s.left, cy: s.up, brightness: s.brightness, invert: s.invert,
  ...(shiny ? { mode: "line" } : { contrast: s.contrast, mode: s.line ? "line" : "photo", localContrast: s.even, sharpen: s.sharpen, oval: s.oval, fade: s.fade ? 4 : 0 }),
});
export const brushOf = (s: Settings) => ({ temp: s.temp, slowest: s.slowest, pitch: s.pitch, trim: s.trim });
export const shineOf = (s: Settings) => ({ temp: s["shine-temp"], speed: s["shine-speed"], trim: s["shine-trim"] });
export const finishOf = (p: Project): Finish => (p.finish === "shine" ? { shine: true, brush: shineOf(p.settings), second: p.second?.picture } : { brush: { ...brushOf(p.settings), profile: p.profile ? loadProfile(p.profile) : publishedProfile } });

const KIND = "heatbrush-project", FORMAT = 1;
/** Largest things a project may hold. A zip can claim to be anything, so it is asked before it is unpacked. */
const MOST = { pictures: 20, pixels: 16e6, notes: 1e6, sliced: 250e6, file: 120e6 };

/** One zip file with the picture, the sliced file and the settings in it. */
export function writeProject(p: Project): Uint8Array<ArrayBuffer> {
  const { pictures, second, plate, ...rest } = p, files: Record<string, Uint8Array> = { "plate.gcode": strToU8(plate.sliced) };
  pictures.forEach((q, i) => { files[`picture-${i + 1}.png`] = writePng(q); });
  if (second) files["second.png"] = writePng(second.picture);
  files["project.json"] = strToU8(JSON.stringify({ kind: KIND, format: FORMAT, version: VERSION, ...rest, pictures: pictures.length, second: second?.name, plate: plate.name }, null, 1));
  return pack(files);
}

/** Adds a list of checksums, so a damaged file is noticed before anything is planned from it. */
export function pack(files: Record<string, Uint8Array>): Uint8Array<ArrayBuffer> {
  const sums = strToU8(JSON.stringify(Object.fromEntries(Object.entries(files).map(([n, f]) => [n, crc32(f)])))), mtime = new Date("2026-01-01T12:00:00");
  return zipSync(Object.fromEntries([...Object.entries(files), ["sums.json", sums] as const].map(([n, f]) => [n, [f, { level: n.endsWith(".png") ? 0 : 6, mtime }]])));
}

const NOT_OURS = "This is not a HeatBrush project. Choose a file that was saved here, ending in .heatbrush.";
const DAMAGED = "This project file is damaged or was changed. Nothing was opened. Use another copy of it.";
const isText = (v: unknown, most: number): v is string => typeof v === "string" && v.length > 0 && v.length <= most;

/** Reads a project file. Anything broken or strange is refused, and nothing half opened is handed back. */
export function readProject(bytes: Uint8Array): Project & { version: string } {
  if (bytes.length > MOST.file) throw new Error(NOT_OURS);
  let files: Record<string, Uint8Array>, total = 0;
  try {
    files = unzipSync(bytes, { filter: ({ name, originalSize }) => { total += originalSize; const most = name === "plate.gcode" ? MOST.sliced : /^(picture-\d{1,2}|second)\.png$/.test(name) ? MOST.pixels * 5 : /^(project|sums)\.json$/.test(name) ? MOST.notes : 0; if (!most) return false; if (originalSize > most || total > MOST.sliced * 2) throw new Error("too large"); return true; } });
  } catch { throw new Error(bytes[0] === 0x50 && bytes[1] === 0x4b ? DAMAGED : NOT_OURS); }
  if (!files["project.json"]) throw new Error(NOT_OURS);

  let sums: Record<string, number>, j: Record<string, unknown>;
  try { sums = JSON.parse(strFromU8(files["sums.json"])); j = JSON.parse(strFromU8(files["project.json"])); } catch { throw new Error(DAMAGED); }
  const names = Object.keys(files).filter((n) => n !== "sums.json");
  if (!sums || names.length !== Object.keys(sums).length || names.some((n) => crc32(files[n]) !== sums[n])) throw new Error(DAMAGED);
  if (j?.kind !== KIND) throw new Error(NOT_OURS);
  if (j.format !== FORMAT) throw new Error("This project was saved by a newer HeatBrush. Reload the page to get the newest version, then open it again.");

  const strange = (what: string): never => { throw new Error(`This project cannot be opened: ${what}. Nothing was changed.`); };
  const given = (typeof j.settings === "object" && j.settings !== null ? j.settings : {}) as Record<string, unknown>;
  for (const [id, [least, most]] of Object.entries(SLIDERS)) { const v = given[id]; if (typeof v !== "number" || !(v >= least && v <= most)) strange(`its setting “${id}” is missing or out of range`); }
  for (const id of SWITCHES) if (typeof given[id] !== "boolean") strange(`its setting “${id}” is missing`);
  const settings = Object.fromEntries([...Object.keys(SLIDERS), ...SWITCHES].map((k) => [k, given[k]])) as Settings;
  if (j.finish !== "wood" && j.finish !== "shine") strange("it does not say burn or shine");
  if (!isText(j.colour, 20) || !Object.hasOwn(FILAMENTS, j.colour)) strange("its filament colour is unknown");
  if (!isText(j.name, 200) || !isText(j.plate, 300) || !isText(j.version, 20)) strange("a name in it is missing or too long");
  if (typeof j.squares !== "number" || !Number.isInteger(j.squares) || j.squares < 0 || j.squares > 200 || typeof j.drawing !== "boolean") strange("its picture settings do not make sense");
  if (j.second !== undefined && !isText(j.second, 60)) strange("the name of its second picture is missing");
  const about = j.about as Record<string, unknown> | undefined;
  if (about !== undefined && (typeof about !== "object" || about === null || Object.entries(about).some(([k, v]) => !["picture", "name", "qr"].includes(k) || !isText(v, 500)))) strange("its link does not make sense");
  if (j.profile !== undefined) { let ok = formProblems(j.profile).length === 0; if (ok) try { loadProfile(j.profile as SavedProfile); } catch { ok = false; } if (!ok) strange("its own shades are not complete"); }

  const count = j.pictures;
  if (typeof count !== "number" || !Number.isInteger(count) || count < 1 || count > MOST.pictures) strange("it holds no picture");
  const open = (name: string): Picture => { try { return readPng(files[name], MOST.pixels); } catch { return strange("a picture in it cannot be read"); } };
  const pictures = Array.from({ length: count as number }, (_, i) => open(`picture-${i + 1}.png`));
  if (!files["plate.gcode"]?.length) strange("the sliced plate is missing");
  return {
    version: j.version as string, finish: j.finish as "wood" | "shine", colour: j.colour as string, name: j.name as string, squares: j.squares as number, drawing: j.drawing as boolean, settings, pictures,
    plate: { name: j.plate as string, sliced: strFromU8(files["plate.gcode"]) },
    ...(about ? { about: about as Record<string, string> } : {}), ...(j.second ? { second: { name: j.second as string, picture: open("second.png") } } : {}), ...(j.profile ? { profile: j.profile as SavedProfile } : {}),
  };
}
