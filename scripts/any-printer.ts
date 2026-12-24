import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { strToU8, unzipSync, zipSync } from "fflate";
import { lampTest } from "../src/core/anyprinter";
import { SHINE } from "../src/core/shine";

/**
 * Makes the lamp test for ordinary printers, slices it for five of them and reads back every polishing move.
 * usage: npm run any-printer     needs Docker and the slicer image from `npm run slices`, about 1 minute
 */
const image = "heatbrush-orca:2.4.3", work = resolve("out/any-printer"), file = "samples/any-printer/lamp-test.3mf";
const PRINTERS = [
  { folder: "Snapmaker", machine: "Snapmaker U1 (0.4 nozzle)", process: "0.20mm Standard @Snapmaker U1 (0.4 nozzle)", plastic: "Generic PLA @U1 0.4 nozzle" },
  { folder: "BBL", machine: "Bambu Lab A1 0.4 nozzle", process: "0.20mm Standard @BBL A1", plastic: "Bambu PLA Basic @BBL A1", extra: { before_layer_change_gcode: "G92 E0" } }, // asked for when slicing without a window
  { folder: "Creality", machine: "Creality Ender-3 V3 SE 0.4 nozzle", process: "0.20mm Standard @Creality Ender3V3SE 0.4", plastic: "Creality Generic PLA" },
  { folder: "Prusa", machine: "Prusa MK4S 0.4 nozzle", process: "0.20mm SPEED @MK4S 0.4", plastic: "Prusa Generic PLA @MK4S" },
  { folder: "Elegoo", machine: "Elegoo Neptune 4 (0.4 nozzle)", process: "0.20mm Standard @Elegoo Neptune4 (0.4 nozzle)", plastic: "Generic PLA @Elegoo" },
];

rmSync(work, { recursive: true, force: true }); mkdirSync(join(work, "profiles"), { recursive: true }); mkdirSync("samples/any-printer", { recursive: true });
writeFileSync(file, lampTest());
const docker = (...a: string[]) => execFileSync("docker", a, { encoding: "utf8", stdio: ["ignore", "pipe", "inherit"], maxBuffer: 1e9 });
docker("run", "--rm", "-v", `${work}/profiles:/p`, image, "bash", "-c", `cd /opt/squashfs-root/resources/profiles && cp -r OrcaFilamentLibrary ${PRINTERS.map((p) => p.folder).join(" ")} /p && chmod -R a+rwX /p`);

type Profile = Record<string, unknown> & { name?: string; type?: string; inherits?: string };
const read = (folder: string) => {
  const known = new Map<string, Profile>();
  for (const at of ["OrcaFilamentLibrary", folder]) for (const f of readdirSync(join(work, "profiles", at), { recursive: true, encoding: "utf8" }).sort()) if (f.endsWith(".json")) {
    try { const p = JSON.parse(readFileSync(join(work, "profiles", at, f), "utf8").replace(/^\uFEFF/, "")) as Profile; if (p.name) known.set(`${p.type}/${p.name}`, p); } catch { /* not a profile */ }
  }
  const full = (kind: string, name: string): Profile => {
    const p = known.get(`${kind}/${name}`);
    if (!p) throw new Error(`No ${kind} profile “${name}”. Close ones: ${[...known.keys()].filter((k) => k.startsWith(kind) && k.toLowerCase().includes(name.toLowerCase().split(" ")[1] ?? "")).slice(0, 25).join(", ")}`);
    return { ...(p.inherits ? full(kind, p.inherits) : {}), ...p };
  };
  return full;
};
PRINTERS.forEach((p, i) => {
  const dir = join(work, String(i)), full = read(p.folder), put = (f: string, q: Profile) => writeFileSync(join(dir, f), JSON.stringify({ ...q, from: "system", inherits: "" }));
  mkdirSync(join(dir, "out"), { recursive: true });
  const machine = { ...full("machine", p.machine), ...("extra" in p ? p.extra : {}) }, process = { ...full("process", p.process), compatible_printers: [p.machine], compatible_printers_condition: "" }, plastic = { ...full("filament", p.plastic), compatible_printers: [p.machine], compatible_printers_condition: "" };
  put("machine.json", machine); put("process.json", process); put("plastic.json", plastic);
  // Without a window the slicer wants the printer's settings inside the project too. The shapes and their polishing settings stay as they are.
  const project = { ...machine, ...process, ...plastic, name: "project_settings", from: "project", version: "2.0.0.0", printer_settings_id: p.machine, print_settings_id: p.process, filament_settings_id: [p.plastic], inherits: "", inherits_group: ["", "", ""], different_settings_to_system: ["", "", ""] };
  writeFileSync(join(dir, "lamp-test.3mf"), zipSync({ ...unzipSync(lampTest()), "Metadata/project_settings.config": strToU8(JSON.stringify(project)) }));
});
docker("run", "--rm", "--network", "none", "--memory", "2g", "-v", `${work}:/work`, image, "bash", "-c",
  `for i in ${PRINTERS.map((_, i) => i).join(" ")}; do cd /work/$i; xvfb-run -a timeout 120 /opt/squashfs-root/AppRun --slice 0 --arrange 1 --load-settings "machine.json;process.json" --load-filaments plastic.json --outputdir out lamp-test.3mf > log.txt 2>&1; done; chmod -R a+rwX /work`);

type Move = { x: number; y: number; dx: number; dy: number; e: number; feed: number };
/** Every ironing move of a sliced file, with the plastic it asks for. */
function ironing(text: string): Move[] {
  let x = 0, y = 0, e = 0, feed = 0, relative = false, on = false; const moves: Move[] = [];
  for (const line of text.split("\n")) {
    if (/^;\s?(TYPE|FEATURE):/.test(line)) on = /ironing/i.test(line);
    if (line.startsWith("M83")) relative = true; if (line.startsWith("M82")) relative = false;
    if (line.startsWith("G92") && /E/.test(line)) e = Number(/E(-?[\d.]+)/.exec(line)![1]);
    if (!/^G[0123] /.test(line)) continue;
    const at = (k: string) => { const m = new RegExp(`${k}(-?[\\d.]+)`).exec(line.split(";")[0]); return m ? Number(m[1]) : undefined; };
    const nx = at("X") ?? x, ny = at("Y") ?? y, ee = at("E"), de = ee === undefined ? 0 : relative ? ee : ee - e; feed = at("F") ?? feed;
    if (ee !== undefined && !relative) e = ee;
    if (on && line.startsWith("G1 ") && (nx !== x || ny !== y)) moves.push({ x: (x + nx) / 2, y: (y + ny) / 2, dx: nx - x, dy: ny - y, e: de, feed });
    x = nx; y = ny;
  }
  return moves;
}

type Row = { printer: string; time: string; hearts: { brushedMm: number; plasticMm: number; angle: number }[]; square: { brushedMm: number; plasticMm: number } };
const bad: string[] = [];
const rows = PRINTERS.flatMap((p, i): Row[] => {
  const out = join(work, String(i), "out", "plate_1.gcode");
  if (!existsSync(out)) { bad.push(`${p.machine}: not sliced. ${readFileSync(join(work, String(i), "log.txt"), "utf8").trim().split("\n").slice(-2).join(" ")}`); return []; }
  const text = readFileSync(out, "utf8"), moves = ironing(text).filter((m) => m.feed <= SHINE.speed * 60 + 1), xs = moves.map((m) => m.x), mid = (Math.min(...xs) + Math.max(...xs)) / 2;
  const sum = (ms: Move[]) => ({ brushedMm: Math.round(ms.reduce((s, m) => s + Math.hypot(m.dx, m.dy), 0)), plasticMm: Number(ms.reduce((s, m) => s + Math.max(0, m.e), 0).toFixed(3)) });
  /** Direction of the long rows, 0 to 179 degrees. */
  const angle = (ms: Move[]) => { const long = ms.filter((m) => Math.hypot(m.dx, m.dy) > 5).map((m) => ((Math.atan2(m.dy, m.dx) * 180) / Math.PI + 360) % 180).sort((a, b) => a - b); return Math.round(long[long.length >> 1]) % 180; };
  const one = moves.filter((m) => m.x < mid - 8), two = moves.filter((m) => m.x > mid + 8), square = sum(moves.filter((m) => Math.abs(m.x - mid) <= 8));
  const hearts = [one, two].map((ms) => ({ ...sum(ms), angle: angle(ms) })), turn = Math.abs(hearts[0].angle - hearts[1].angle);
  if (hearts.some((h) => h.plasticMm > 0 || h.brushedMm < 1000)) bad.push(`${p.machine}: a heart is not polished empty`);
  if (turn !== 90) bad.push(`${p.machine}: the hearts are ${turn} degrees apart`);
  if (!(square.plasticMm > 0)) bad.push(`${p.machine}: the square got no plastic`);
  return [{ printer: p.machine, time: /(?:total estimated time|estimated printing time[^=:]*)\s*[:=]\s*([^\n;]+)/i.exec(text)?.[1].trim() ?? "", hearts, square }];
});
writeFileSync("docs/evidence/any-printer.json", `${JSON.stringify({ command: "npm run any-printer", slicer: "Snapmaker Orca 2.4.3", file, printers: rows }, null, 1)}\n`);
console.table(rows.map((r) => ({ printer: r.printer, time: r.time, "heart plastic mm": r.hearts.map((h) => h.plasticMm).join(" / "), "row angles": r.hearts.map((h) => h.angle).join(" / "), "square plastic mm": r.square.plasticMm })));
if (bad.length) { console.error(bad.join("\n")); process.exit(1); }
