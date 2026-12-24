import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { strToU8, unzipSync, zipSync } from "fflate";
import { project, type Part } from "../src/core/anyprinter";
import type { RGB } from "../src/core/colour";

export const ORCA = "Snapmaker Orca 2.4.3";
const image = "heatbrush-orca:2.4.3";
const docker = (...a: string[]) => execFileSync("docker", a, { encoding: "utf8", stdio: ["ignore", "pipe", "inherit"], maxBuffer: 1e9 });
type Profile = Record<string, unknown> & { name?: string; type?: string; inherits?: string };
let known: Map<string, Profile> | undefined;

/** One of Orca's own profiles. They build on each other, so this writes one out in full. */
function profile(kind: string, name: string): Profile {
  if (!known) {
    const at = resolve("out/orca-profiles"); known = new Map();
    if (!existsSync(at)) { mkdirSync(at, { recursive: true }); docker("run", "--rm", "-v", `${at}:/p`, image, "bash", "-c", "cd /opt/squashfs-root/resources/profiles && cp -r OrcaFilamentLibrary Snapmaker /p && chmod -R a+rwX /p"); }
    for (const f of readdirSync(at, { recursive: true, encoding: "utf8" }).sort()) if (f.endsWith(".json")) { try { const p = JSON.parse(readFileSync(join(at, f), "utf8").replace(/^\uFEFF/, "")) as Profile; if (p.name) known.set(`${p.type}/${p.name}`, p); } catch { /* not a profile */ } }
  }
  const p = known.get(`${kind}/${name}`); if (!p) throw new Error(`No ${kind} profile “${name}”.`);
  return { ...(p.inherits ? profile(kind, p.inherits) : {}), ...p };
}

/**
 * Slices a plate for the U1 with the stock 0.20 mm settings and generic PLA, one colour for each head. Needs Docker and the image from `npm run slices`.
 * The settings travel inside the project, as they do when the app saves one. Loaded on the command line instead, Orca takes a plate of several colours for one colour and leaves out the prime tower.
 */
export function sliceInOrca(folder: string, title: string, parts: Part[], colours: RGB[]): string {
  const work = resolve(folder); rmSync(work, { recursive: true, force: true }); mkdirSync(work, { recursive: true });
  const machine = profile("machine", "Snapmaker U1 (0.4 nozzle)"), process_ = profile("process", "0.20mm Standard @Snapmaker U1 (0.4 nozzle)"), plastic = profile("filament", "Generic PLA @U1 0.4 nozzle");
  const each = Object.fromEntries(Object.entries(plastic).map(([k, v]) => [k, Array.isArray(v) && v.length === 1 ? colours.map(() => v[0] as unknown) : v]));
  const settings = { ...machine, ...process_, ...each, name: "project_settings", from: "project", version: "2.0.0.0", printer_settings_id: machine.name, print_settings_id: process_.name, filament_settings_id: colours.map(() => plastic.name), filament_colour: colours.map((c) => `#${c.map((v) => v.toString(16).padStart(2, "0")).join("").toUpperCase()}`), inherits: "", inherits_group: colours.map(() => "").concat("", ""), different_settings_to_system: colours.map(() => "").concat("", "") };
  writeFileSync(join(work, "plate.3mf"), zipSync({ ...unzipSync(project(title, parts, [135, 135])), "Metadata/project_settings.config": strToU8(JSON.stringify(settings)) }));
  docker("run", "--rm", "--network", "none", "--memory", "2g", "-v", `${work}:/work`, image, "bash", "-c", "cd /work; mkdir -p out; xvfb-run -a timeout 200 /opt/squashfs-root/AppRun --slice 0 --arrange 0 --outputdir out plate.3mf > log.txt 2>&1; chmod -R a+rwX /work");
  const file = join(work, "out", "plate_1.gcode");
  if (!existsSync(file)) throw new Error(readFileSync(join(work, "log.txt"), "utf8").split("\n").slice(-5).join("\n"));
  return readFileSync(file, "utf8");
}

/** What the slicer says a plate takes, and what of it goes into the prime tower. */
export function costOf(gcode: string): { minutes: number; grams: number; towerGrams: number; spools: number; headChanges: number } {
  const said = (what: string) => new RegExp(`^; ${what} = (.+)$`, "m").exec(gcode)?.[1] ?? "", used = (what: string) => said(what).split(",").map(Number);
  const [, d = 0, h = 0, m = 0, s = 0] = (/(?:(\d+)d )?(?:(\d+)h )?(?:(\d+)m )?(\d+)s/.exec(said("estimated printing time \\(normal mode\\)")) ?? []).map((v) => Number(v ?? 0));
  const mm = used("filament used \\[mm\\]"), g = used("filament used \\[g\\]"), perMm = g[0] / mm[0];
  let tower = false, e = 0; for (const line of gcode.split("\n")) { if (line.startsWith("; WIPE_TOWER_START")) tower = true; else if (line.startsWith("; WIPE_TOWER_END")) tower = false; else if (tower && line.startsWith("G1 ")) e += Number(/ E(-?[\d.]+)/.exec(line)?.[1] ?? 0); }
  const round = (v: number, n = 10) => Math.round(v * n) / n, heads = [...gcode.matchAll(/^T([0-3])\b/gm)].map((t) => t[1]);
  return { minutes: round(d * 1440 + h * 60 + m + s / 60), grams: round(g.reduce((a, b) => a + b, 0), 100), towerGrams: round(e * perMm, 100), spools: g.filter((v) => v > 0).length, headChanges: heads.filter((t, i) => i && t !== heads[i - 1]).length };
}
