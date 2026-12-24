import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { strToU8, unzipSync, zipSync } from "fflate";
import { project, type Part } from "../src/core/anyprinter";
import type { RGB } from "../src/core/colour";
import { readSliced, words } from "../src/core/gcode";
import { coverFrom, paintGloss, PASS } from "../src/core/gloss";
import { likeGrid, sample } from "../src/core/grid";
import type { Picture } from "../src/core/image";
import { shine } from "../src/core/job";
import { outline } from "../src/core/plate";
import { strokesFromFile } from "../src/core/readback";
import { addDose } from "../src/core/render";
import { checkFile } from "../src/core/safety";

/**
 * One plate that keeps all four heads busy: heads 1 to 3 print a night scene in three colours, the empty head 4 polishes a moon and stars into the sky.
 * usage: npm run four-heads     needs Docker and the slicer image from `npm run slices`, about 2 minutes
 */
const image = "heatbrush-orca:2.4.3", work = resolve("out/four-heads"), SIZE = 70, THICK = 2.4, INLAY = 1.8;
const COLOURS: RGB[] = [[30, 44, 104], [42, 122, 116], [236, 232, 220]];
type Point = [number, number];

/** The part of the round plate below a line of hills. */
function below(hill: (x: number) => number, r = SIZE / 2): Point[] {
  const xs = Array.from({ length: 121 }, (_, i) => -r + (i / 120) * 2 * r).filter((x) => hill(x) > -Math.sqrt(Math.max(0, r * r - x * x)) + 0.05 && Math.hypot(x, hill(x)) < r - 0.05);
  const a = xs[0], b = xs[xs.length - 1], from = Math.atan2(hill(a), a), to = Math.atan2(hill(b), b);
  // Along the hill from right to left, then along the rim underneath and back.
  const start = from < 0 ? from + 2 * Math.PI : from, end = to <= 0 ? to + 2 * Math.PI : to + 2 * Math.PI, rim = Array.from({ length: 97 }, (_, i): Point => { const t = start + (i / 96) * (end - start); return [(r - 0.01) * Math.cos(t), (r - 0.01) * Math.sin(t)]; });
  return [...xs.map((x): Point => [x, hill(x)]).reverse(), ...rim];
}
const parts: Part[] = [
  { name: "sky", kind: "normal_part", outline: outline("coaster", SIZE), from: 0, to: THICK, settings: { extruder: "1" } },
  { name: "hills", kind: "normal_part", outline: below((x) => -5 + 5 * Math.sin((x + 6) / 8.5) + 2 * Math.sin(x / 4)), from: INLAY, to: THICK, settings: { extruder: "2" } },
  { name: "snow", kind: "normal_part", outline: below((x) => -18 + 4.5 * Math.cos((x - 5) / 11)), from: INLAY, to: THICK, settings: { extruder: "3" } },
];

/** A moon and five stars, dark on white, as wide as the plate. */
function night(n = 700): Picture {
  const data = new Uint8ClampedArray(n * n * 4).fill(255), mm = SIZE / n;
  const stars: [number, number, number][] = [[-20, 13, 3.6], [-9, 25, 3], [-3, 12, 2.6], [22, 3, 2.8], [-27, 2.5, 2.6]];
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = (i + 0.5) * mm - SIZE / 2, y = SIZE / 2 - (j + 0.5) * mm;
    const moon = Math.hypot(x - 11, y - 14) < 10 && Math.hypot(x - 6.5, y - 16.5) > 8.2;
    const star = stars.some(([cx, cy, r]) => { const a = Math.atan2(y - cy, x - cx) - Math.PI / 2, d = Math.hypot(x - cx, y - cy), k = Math.abs((((a / (2 * Math.PI)) * 5) % 1 + 1) % 1 - 0.5) * 2; return d < r * (0.45 + 0.55 * k); });
    if (moon || star) data.set([0, 0, 0], (j * n + i) * 4);
  }
  return { width: n, height: n, data };
}

if (!process.argv.includes("--sliced")) {
  type Profile = Record<string, unknown> & { name?: string; type?: string; inherits?: string };
  rmSync(work, { recursive: true, force: true }); mkdirSync(join(work, "profiles"), { recursive: true });
  const docker = (...a: string[]) => execFileSync("docker", a, { encoding: "utf8", stdio: ["ignore", "pipe", "inherit"], maxBuffer: 1e9 });
  docker("run", "--rm", "-v", `${work}/profiles:/p`, image, "bash", "-c", "cd /opt/squashfs-root/resources/profiles && cp -r OrcaFilamentLibrary Snapmaker /p && chmod -R a+rwX /p");
  const known = new Map<string, Profile>();
  for (const f of readdirSync(join(work, "profiles"), { recursive: true, encoding: "utf8" }).sort()) if (f.endsWith(".json")) { try { const p = JSON.parse(readFileSync(join(work, "profiles", f), "utf8").replace(/^\uFEFF/, "")) as Profile; if (p.name) known.set(`${p.type}/${p.name}`, p); } catch { /* not a profile */ } }
  const full = (kind: string, name: string): Profile => { const p = known.get(`${kind}/${name}`); if (!p) throw new Error(`No ${kind} profile “${name}”.`); return { ...(p.inherits ? full(kind, p.inherits) : {}), ...p }; };
  const machine = full("machine", "Snapmaker U1 (0.4 nozzle)"), process_ = full("process", "0.20mm Standard @Snapmaker U1 (0.4 nozzle)"), plastic = full("filament", "Generic PLA @U1 0.4 nozzle");
  const put = (f: string, p: Profile) => writeFileSync(join(work, f), JSON.stringify({ ...p, from: "system", inherits: "" }));
  put("machine.json", machine); put("process.json", process_);
  const hex = (c: RGB) => `#${c.map((v) => v.toString(16).padStart(2, "0")).join("").toUpperCase()}`;
  COLOURS.forEach((c, i) => put(`plastic-${i + 1}.json`, { ...plastic, default_filament_colour: [hex(c)] }));
  const settings = { ...machine, ...process_, ...plastic, name: "project_settings", from: "project", version: "2.0.0.0", printer_settings_id: machine.name, print_settings_id: process_.name, filament_settings_id: COLOURS.map(() => plastic.name), filament_colour: COLOURS.map(hex), inherits: "", inherits_group: ["", "", "", "", ""], different_settings_to_system: ["", "", "", "", ""] };
  writeFileSync(join(work, "plate.3mf"), zipSync({ ...unzipSync(project("HeatBrush night plate", parts, [135, 135])), "Metadata/project_settings.config": strToU8(JSON.stringify(settings)) }));
  docker("run", "--rm", "--network", "none", "--memory", "2g", "-v", `${work}:/work`, image, "bash", "-c", `cd /work; mkdir -p out; xvfb-run -a timeout 200 /opt/squashfs-root/AppRun --slice 0 --arrange 0 --load-settings "machine.json;process.json" --load-filaments "plastic-1.json;plastic-2.json;plastic-3.json" --outputdir out plate.3mf > log.txt 2>&1; chmod -R a+rwX /work`);
}
const file = join(work, "out", "plate_1.gcode");
if (!existsSync(file)) throw new Error(readFileSync(join(work, "log.txt"), "utf8").split("\n").slice(-5).join("\n"));
const sliced = readFileSync(file, "utf8"), print = readSliced(sliced);
const job = shine(night(), print, { size: SIZE }), check = checkFile(job.output, sliced);
if (!check.safe || !check.contactMm) throw new Error(check.findings.filter((f) => !f.ok).map((f) => f.detail).join(" ") || "nothing was brushed");
mkdirSync("samples/four-heads", { recursive: true }); writeFileSync("samples/four-heads/night.gcode", job.output);

// Draw it from the finished file: which head printed each point of the top, and where head 4 polished.
const m = print.mask, who = new Uint8Array(m.w * m.h); let tool = 0, x = 0, y = 0, z = 0;
for (const line of sliced.split("\n")) {
  const t = /^T([0-3])\b/.exec(line); if (t) tool = Number(t[1]);
  if (!/^G[01] /.test(line)) continue;
  const w = words(line), nx = w.X ?? x, ny = w.Y ?? y; z = w.Z ?? z;
  if ((w.E ?? 0) > 0 && Math.abs(z - print.topZ) < 0.01) { const n = Math.ceil(Math.hypot(nx - x, ny - y) / 0.1); for (let k = 0; k <= n; k++) for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) { const i = Math.round((x + ((nx - x) * k) / Math.max(1, n) + a * 0.12 - m.x0) / m.cell), j = Math.round((y + ((ny - y) * k) / Math.max(1, n) + b * 0.12 - m.y0) / m.cell); if (i >= 0 && i < m.w && j >= 0 && j < m.h) who[j * m.w + i] = tool + 1; } }
  x = nx; y = ny;
}
const s = strokesFromFile(job.output), dose = likeGrid(m);
addDose(dose, Array.from({ length: s.count }, (_, i) => { const [x1, y1, x2, y2] = s.data.subarray(i * 5, i * 5 + 5); return { x1, y1, x2, y2, speed: PASS }; }), 300);
const cover = coverFrom(dose.data);
let i0 = m.w, i1 = 0, j0 = m.h, j1 = 0; m.data.forEach((v, n) => { if (v) { const i = n % m.w, j = Math.floor(n / m.w); i0 = Math.min(i0, i); i1 = Math.max(i1, i); j0 = Math.min(j0, j); j1 = Math.max(j1, j); } });
/** How much of a point belongs to a head, with the steps of the grid smoothed away. */
const soft = (on: (n: number) => boolean) => { const g = likeGrid(m); for (let j = 1; j < m.h - 1; j++) for (let i = 1; i < m.w - 1; i++) { let v = 0; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) v += Number(on((j + a) * m.w + i + b)); g.data[j * m.w + i] = v / 9; } return g; };
const edge = (v: number) => { const t = Math.min(1, Math.max(0, (v - 0.36) / 0.28)); return t * t * (3 - 2 * t); };
const heads = COLOURS.map((_, h) => soft((n) => m.data[n] > 0 && who[n] === h + 1)), whole = soft((n) => m.data[n] > 0), BACK: RGB = [255, 240, 214];
/** The plate under a lamp, at any size. */
function drawAt(light: { x: number; y: number }, W: number, pad: number): Uint8Array {
  const lit = COLOURS.map((c) => { const px = new Uint8ClampedArray(m.w * m.h * 4), all = { ...m, data: new Float32Array(m.data.length).fill(1) }; paintGloss(px, all, cover, c, light); return px; }), out = new Uint8Array(W * W * 3), P = W - 2 * pad;
  for (let py = 0; py < W; py++) for (let px = 0; px < W; px++) {
    const fi = i0 + ((px - pad) / P) * (i1 - i0), fj = j1 - ((py - pad) / P) * (j1 - j0), o = (py * W + px) * 3, X = m.x0 + fi * m.cell, Y = m.y0 + fj * m.cell;
    const inside = fi < 1 || fj < 1 || fi > m.w - 2 || fj > m.h - 2 ? 0 : edge(sample(whole, X, Y));
    const c: RGB = [0, 0, 0];
    if (inside > 0) {
      const k = heads.map((g) => sample(g, X, Y)), best = k.indexOf(Math.max(...k)), next = k.map((v, n) => (n === best ? -1 : v)).reduce((q, v, n, l) => (v > l[q] ? n : q), best === 0 ? 1 : 0), mix = edge(k[best] / (k[best] + k[next] + 1e-6));
      const i = Math.floor(fi), j = Math.floor(fj), u = fi - i, v = fj - j, at = (px: Uint8ClampedArray, n: number) => { const g = (a: number, b: number) => px[((m.h - 1 - (j + b)) * m.w + i + a) * 4 + n]; return (g(0, 0) * (1 - u) + g(1, 0) * u) * (1 - v) + (g(0, 1) * (1 - u) + g(1, 1) * u) * v; };
      for (let n = 0; n < 3; n++) c[n] = at(lit[best], n) * mix + at(lit[next], n) * (1 - mix);
    }
    for (let n = 0; n < 3; n++) out[o + n] = c[n] * inside + BACK[n] * (1 - inside);
  }
  return out;
}
const ffmpeg = (input: Buffer, size: number, ...a: string[]) => execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", `${size}x${size}`, "-r", "12", "-i", "-", ...a], { input, maxBuffer: 1e9 });
const FRAMES = 48, film = Buffer.concat(Array.from({ length: FRAMES }, (_, k) => drawAt({ x: 0.5 - 0.42 * Math.cos((2 * Math.PI * k) / FRAMES), y: 0.7 }, 480, 16)));
ffmpeg(film, 480, "-vf", "scale=400:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=64[p];[b][p]paletteuse=dither=none:diff_mode=rectangle", "docs/images/night.gif");
// What the site needs to move the lamp live: where the sky was polished, and the hills and snow to lay over it.
const N = 560, polish = Buffer.alloc(N * N * 4), hills = Buffer.alloc(N * N * 4), shown = likeGrid(m), still = drawAt({ x: 0.5, y: 0.7 }, N, 0); shown.data.set(cover);
for (let py = 0; py < N; py++) for (let px = 0; px < N; px++) {
  const X = m.x0 + (i0 + (px / N) * (i1 - i0)) * m.cell, Y = m.y0 + (j1 - (py / N) * (j1 - j0)) * m.cell, o = (py * N + px) * 4, inside = Math.round(255 * edge(sample(whole, X, Y))), k = heads.map((g) => sample(g, X, Y));
  polish.fill(Math.round(255 * sample(shown, X, Y)), o, o + 3); polish[o + 3] = inside;
  for (let n = 0; n < 3; n++) hills[o + n] = still[(py * N + px) * 3 + n];
  hills[o + 3] = Math.round(inside * edge((k[1] + k[2]) / (k[0] + k[1] + k[2] + 1e-6)));
}
const layer = (data: Buffer, ...a: string[]) => execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgba", "-s", `${N}x${N}`, "-i", "-", "-frames:v", "1", "-c:v", "libwebp", ...a], { input: data });
layer(polish, "-lossless", "1", "src/site/data/night-polish.webp"); layer(hills, "-lossless", "1", "src/site/data/night-hills.webp");
ffmpeg(Buffer.from(drawAt({ x: 0.72, y: 0.7 }, 960, 0)), 960, "-frames:v", "1", "-c:v", "libwebp", "-quality", "82", "src/site/data/night.webp");
const firmware = JSON.parse(((o) => o.slice(o.indexOf("{")))(execFileSync("scripts/firmware.sh", ["samples/four-heads/night.gcode"], { encoding: "utf8", maxBuffer: 1e9 }))) as Record<string, unknown>;
const swaps = [...sliced.matchAll(/^T([0-3])\b/gm)].map((t) => t[1]).filter((t, i, a) => t !== a[i - 1]).length - 1;
const grams = /filament used \[g\] = ([\d., ]+)/.exec(sliced)?.[1], time = /estimated printing time \(normal mode\) = (.+)/.exec(sliced)?.[1];
const saved = { command: "npm run four-heads", slicer: "Snapmaker Orca 2.4.3", file: "samples/four-heads/night.gcode", printTime: time, grams, headChangesWhilePrinting: swaps, polishMinutes: Math.ceil(job.plan.brushSeconds / 60), rulesPassed: `${check.findings.filter((f) => f.ok).length} of ${check.findings.length}`, topPrintedBy: [...new Set(who)].filter(Boolean).sort().map((h) => `head ${h}`), firmware };
writeFileSync("docs/evidence/four-heads.json", `${JSON.stringify(saved, null, 1)}\n`);
console.log(JSON.stringify(saved, null, 1).slice(0, 1800), print.warnings);
