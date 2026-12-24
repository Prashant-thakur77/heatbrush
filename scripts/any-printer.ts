import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { strToU8, unzipSync, zipSync } from "fflate";
import { BROWN_TEST, brownTest, lampTest } from "../src/core/anyprinter";
import { SHINE } from "../src/core/shine";
import { patchCentre } from "../src/core/testplate";

/**
 * Makes the lamp test and the brown test for ordinary printers, slices them for five of them and reads back every polishing move.
 * usage: npm run any-printer     needs Docker and the slicer image from `npm run slices`, about 2 minutes
 */
const image = "heatbrush-orca:2.4.3", work = resolve("out/any-printer"), TESTS = { "lamp-test": lampTest(), "brown-test": brownTest() };
const PRINTERS = [
  { folder: "Snapmaker", machine: "Snapmaker U1 (0.4 nozzle)", process: "0.20mm Standard @Snapmaker U1 (0.4 nozzle)", plastic: "Generic PLA @U1 0.4 nozzle" },
  { folder: "BBL", machine: "Bambu Lab A1 0.4 nozzle", process: "0.20mm Standard @BBL A1", plastic: "Bambu PLA Basic @BBL A1", extra: { before_layer_change_gcode: "G92 E0" } }, // asked for when slicing without a window
  { folder: "Creality", machine: "Creality Ender-3 V3 SE 0.4 nozzle", process: "0.20mm Standard @Creality Ender3V3SE 0.4", plastic: "Creality Generic PLA" },
  { folder: "Prusa", machine: "Prusa MK4S 0.4 nozzle", process: "0.20mm SPEED @MK4S 0.4", plastic: "Prusa Generic PLA @MK4S" },
  { folder: "Elegoo", machine: "Elegoo Neptune 4 (0.4 nozzle)", process: "0.20mm Standard @Elegoo Neptune4 (0.4 nozzle)", plastic: "Generic PLA @Elegoo" },
];

rmSync(work, { recursive: true, force: true }); mkdirSync(join(work, "profiles"), { recursive: true }); mkdirSync("samples/any-printer", { recursive: true });
for (const [name, bytes] of Object.entries(TESTS)) writeFileSync(`samples/any-printer/${name}.3mf`, bytes);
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
  for (const name of Object.keys(TESTS)) mkdirSync(join(dir, name), { recursive: true });
  const machine = { ...full("machine", p.machine), ...("extra" in p ? p.extra : {}) }, process = { ...full("process", p.process), compatible_printers: [p.machine], compatible_printers_condition: "" }, plastic = { ...full("filament", p.plastic), compatible_printers: [p.machine], compatible_printers_condition: "" };
  put("machine.json", machine); put("process.json", process); put("plastic.json", plastic);
  // Without a window the slicer wants the printer's settings inside the project too. The shapes and their polishing settings stay as they are.
  const project = { ...machine, ...process, ...plastic, name: "project_settings", from: "project", version: "2.0.0.0", printer_settings_id: p.machine, print_settings_id: p.process, filament_settings_id: [p.plastic], inherits: "", inherits_group: ["", "", ""], different_settings_to_system: ["", "", ""] };
  for (const [name, bytes] of Object.entries(TESTS)) writeFileSync(join(dir, `${name}.3mf`), zipSync({ ...unzipSync(bytes), "Metadata/project_settings.config": strToU8(JSON.stringify(project)) }));
});
docker("run", "--rm", "--network", "none", "--memory", "2g", "-v", `${work}:/work`, image, "bash", "-c",
  `for i in ${PRINTERS.map((_, i) => i).join(" ")}; do for t in ${Object.keys(TESTS).join(" ")}; do cd /work/$i; xvfb-run -a timeout 120 /opt/squashfs-root/AppRun --slice 0 --arrange 1 --load-settings "machine.json;process.json" --load-filaments plastic.json --outputdir $t $t.3mf > $t.txt 2>&1; done; done; chmod -R a+rwX /work`);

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

const bad: string[] = [];
const sum = (ms: Move[]) => ({ brushedMm: Math.round(ms.reduce((s, m) => s + Math.hypot(m.dx, m.dy), 0)), plasticMm: Number(ms.reduce((s, m) => s + Math.max(0, m.e), 0).toFixed(3)) });
/** The ironing moves of one test on one printer, with the plate's middle at 0,0. */
function sliced(i: number, name: string): { time: string; moves: Move[] } | undefined {
  const out = join(work, String(i), name, "plate_1.gcode");
  if (!existsSync(out)) { bad.push(`${PRINTERS[i].machine}, ${name}: not sliced. ${readFileSync(join(work, String(i), `${name}.txt`), "utf8").trim().split("\n").slice(-2).join(" ")}`); return; }
  const text = readFileSync(out, "utf8"), moves = ironing(text), mid = (v: number[]) => (Math.min(...v) + Math.max(...v)) / 2, x = mid(moves.map((m) => m.x)), y = mid(moves.map((m) => m.y));
  return { time: /(?:total estimated time|estimated printing time[^=:]*)\s*[:=]\s*([^\n;]+)/i.exec(text)?.[1].trim() ?? "", moves: moves.map((m) => ({ ...m, x: m.x - x, y: m.y - y })) };
}

const lamp = PRINTERS.flatMap((p, i) => {
  const s = sliced(i, "lamp-test"); if (!s) return [];
  /** Direction of the long rows, 0 to 179 degrees. */
  const angle = (ms: Move[]) => { const long = ms.filter((m) => Math.hypot(m.dx, m.dy) > 5).map((m) => ((Math.atan2(m.dy, m.dx) * 180) / Math.PI + 360) % 180).sort((a, b) => a - b); return Math.round(long[long.length >> 1]) % 180; };
  const slow = s.moves.filter((m) => m.feed <= SHINE.speed * 60 + 1), square = sum(slow.filter((m) => Math.abs(m.x) <= 8));
  const hearts = [slow.filter((m) => m.x < -8), slow.filter((m) => m.x > 8)].map((ms) => ({ ...sum(ms), angle: angle(ms) })), turn = Math.abs(hearts[0].angle - hearts[1].angle);
  if (hearts.some((h) => h.plasticMm > 0 || h.brushedMm < 1000)) bad.push(`${p.machine}: a heart is not polished empty`);
  if (turn !== 90) bad.push(`${p.machine}: the hearts are ${turn} degrees apart`);
  if (!(square.plasticMm > 0)) bad.push(`${p.machine}: the square got no plastic`);
  return [{ printer: p.machine, time: s.time, hearts, square }];
});
const brown = PRINTERS.flatMap((p, i) => {
  const s = sliced(i, "brown-test"); if (!s) return [];
  const squares = BROWN_TEST.speeds.map((speed, n) => {
    // Anything faster than the fastest square is the way there.
    const long = s.moves.filter((m) => m.feed <= Math.max(...BROWN_TEST.speeds) * 60 + 1 && Math.abs(m.x - patchCentre(n).x) < BROWN_TEST.patch / 2 && Math.hypot(m.dx, m.dy) > 4), got = [...new Set(long.map((m) => Math.round((m.feed / 60) * 100) / 100))];
    if (got.length !== 1 || got[0] !== speed) bad.push(`${p.machine}: the square for ${speed} mm/s runs at ${got.join(", ") || "nothing"}`);
    const all = sum(long); if (all.plasticMm > 0 || all.brushedMm < 300) bad.push(`${p.machine}: the square for ${speed} mm/s is not ironed empty`);
    return { speed: got[0], ...all };
  });
  return [{ printer: p.machine, time: s.time, squares }];
});
writeFileSync("docs/evidence/any-printer.json", `${JSON.stringify({ command: "npm run any-printer", slicer: "Snapmaker Orca 2.4.3", files: Object.keys(TESTS).map((n) => `samples/any-printer/${n}.3mf`), brownTemp: BROWN_TEST.temp, printers: lamp, brown }, null, 1)}\n`);
console.table(lamp.map((r) => ({ printer: r.printer, time: r.time, "heart plastic mm": r.hearts.map((h) => h.plasticMm).join(" / "), "row angles": r.hearts.map((h) => h.angle).join(" / "), "square plastic mm": r.square.plasticMm })));
console.table(brown.map((r) => ({ printer: r.printer, time: r.time, speeds: r.squares.map((q) => q.speed).join(" / "), "brushed mm": r.squares.map((q) => q.brushedMm).join(" / "), "plastic mm": r.squares.map((q) => q.plasticMm).join(" / ") })));
if (bad.length) { console.error(bad.join("\n")); process.exit(1); }
