import { execFile, execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { basename, join, resolve } from "node:path";
import { cases, parts, type Tri } from "../slice-check/cases";
import { notesFor, readSliced } from "../src/core/gcode";
import { centre, make } from "../src/core/job";
import { checkFile } from "../src/core/safety";

/**
 * Slices 50 different parts and settings in Snapmaker Orca, then burns and polishes a picture on each and checks the result.
 * usage: npm run slices -- [2.4.3|2.4.2] [--firmware] [--sliced]     needs Docker and about 5 minutes
 * --firmware also runs every result through the printer's firmware (about 8 more minutes). --sliced uses the slices of the last run again.
 */
const RELEASES: Record<string, string> = { "2.4.3": "v2.4.3/Snapmaker_Orca_Linux_ubuntu_V2.4.3_x86_64.AppImage", "2.4.2": "v2.4.2/Snapmaker_Orca_Linux_ubuntu_2404_V2.4.2.AppImage" };
const version = process.argv.slice(2).find((a) => /^\d/.test(a)) ?? "2.4.3", image = `heatbrush-orca:${version}`, work = resolve(`out/slices/${version}`);
if (!RELEASES[version]) throw new Error(`Known versions: ${Object.keys(RELEASES).join(", ")}`);
const docker = (...a: string[]) => execFileSync("docker", a, { encoding: "utf8", stdio: ["ignore", "pipe", "inherit"], maxBuffer: 1e9 });
if (spawnSync("docker", ["image", "inspect", image], { stdio: "ignore" }).status) { console.log("Building the slicer image, once..."); docker("build", "-q", "-t", image, "--build-arg", `ORCA_FILE=${RELEASES[version]}`, "slice-check"); }

const id = (i: number) => String(i + 1).padStart(2, "0");
if (!process.argv.includes("--sliced")) slice();
function slice() {
  // Orca's profiles build on each other. The command line wants them written out in full.
  type Profile = Record<string, unknown> & { name?: string; type?: string; inherits?: string };
  const known = new Map<string, Profile>();
  rmSync(work, { recursive: true, force: true }); mkdirSync(join(work, "profiles"), { recursive: true });
  docker("run", "--rm", "-v", `${work}/profiles:/p`, image, "bash", "-c", "cd /opt/squashfs-root/resources/profiles && cp -r --parents OrcaFilamentLibrary/filament Snapmaker/filament Snapmaker/machine Snapmaker/process /p && chmod -R a+rwX /p");
  for (const f of readdirSync(join(work, "profiles"), { recursive: true, encoding: "utf8" }).sort()) if (f.endsWith(".json")) {
    let p: Profile; try { p = JSON.parse(readFileSync(join(work, "profiles", f), "utf8").replace(/^\uFEFF/, "")) as Profile; } catch { continue; }
    if (p.name) known.set(`${p.type}/${p.name}`, p);
  }
  const full = (kind: string, name: string): Profile => { const p = known.get(`${kind}/${name}`); if (!p) throw new Error(`Snapmaker Orca has no ${kind} profile “${name}”.`); return { ...(p.inherits ? full(kind, p.inherits) : {}), ...p }; };
  const stl = (tris: Tri[]) => { const b = Buffer.alloc(84 + tris.length * 50); b.writeUInt32LE(tris.length, 80); tris.forEach((t, i) => t.flat().forEach((v, k) => b.writeFloatLE(v, 84 + i * 50 + 12 + k * 4))); return b; };

  cases.forEach((c, i) => {
    const dir = join(work, "cases", id(i)), put = (f: string, p: Profile) => writeFileSync(join(dir, f), JSON.stringify({ ...p, from: "system", inherits: "" }));
    mkdirSync(dir, { recursive: true }); writeFileSync(join(dir, "part.stl"), stl(parts[c.part]()));
    put("machine.json", full("machine", `Snapmaker U1 (${c.nozzle} nozzle)`)); put("process.json", { ...full("process", `${c.profile} @Snapmaker U1 (${c.nozzle} nozzle)`), ...c.change });
    c.plastics.forEach((p, k) => put(`plastic-${k + 1}.json`, full("filament", `${p} @U1 ${c.nozzle} nozzle`)));
  });
  console.log(`Slicing ${cases.length} parts in Snapmaker Orca ${version}...`);
  docker("run", "--rm", "--network", "none", "--memory", "2g", "-v", `${work}:/work`, image, "/slice.sh");
}

/** A dark ring on white: it fits every plate, and shows at once when something is out of place. */
const N = 160, data = new Uint8ClampedArray(N * N * 4).fill(255);
for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const r = Math.hypot(x - N / 2, y - N / 2); if (r < 74 && r > 44) data.set([25, 25, 25], (y * N + x) * 4); }
const picture = { width: N, height: N, data }, ready: string[] = [];
const rows = cases.map((c, i) => {
  const file = join(work, "sliced", id(i), "plate_1.gcode"), row = { name: c.name, expected: c.expect, got: "", reason: "", topMm: 0, head: 0, notes: [] as string[] };
  if (!existsSync(file)) return { ...row, got: "not sliced" };
  const text = readFileSync(file, "utf8");
  try {
    const print = readSliced(text), top = centre(print.mask), size = Math.min(50, top.width - 6, top.height - 6);
    Object.assign(row, { got: "accept", topMm: print.topZ, head: print.tool + 1, notes: notesFor(print.warnings, "shine") });
    for (const kind of ["burn", "shine"] as const) {
      const job = make([picture], print, { size }, kind === "shine" ? { shine: true } : { brush: { slowest: 3 } }), check = checkFile(job.output, text), out = join(work, `${id(i)}-${kind}.gcode`);
      if (!check.safe || !check.contactMm) { row.got = "unsafe"; row.reason = `${kind}: ${check.findings.filter((f) => !f.ok).map((f) => f.detail).join(" ") || "nothing was brushed"}`; }
      writeFileSync(out, job.output); ready.push(out);
    }
  } catch (e) { row.got = "refuse"; row.reason = (e as Error).message; }
  return row;
});

let firmware: { accepted: string; largestPathErrorMm: number; brushHeadFilamentSteps: number; refused: string[] } | undefined;
if (process.argv.includes("--firmware")) {
  const refused: string[] = [], queue = [...ready]; let far = 0, steps = 0;
  type Report = { accepted: boolean; reason: string; brush: { largestPathErrorMm: number; brushHeadFilamentSteps: number } };
  const run = (f: string) => new Promise<Report>((done) => execFile("scripts/firmware.sh", [f], { maxBuffer: 1e9 }, (_, out) => done(JSON.parse(out.slice(out.indexOf("{"))) as Report)));
  await Promise.all([1, 2, 3, 4].map(async () => {
    for (let f = queue.shift(); f; f = queue.shift()) {
      const o = await run(f);
      if (!o.accepted) refused.push(`${basename(f)}: ${o.reason}`); else { far = Math.max(far, o.brush.largestPathErrorMm); steps += o.brush.brushHeadFilamentSteps; }
      process.stdout.write(o.accepted ? "." : "x");
    }
  }));
  firmware = { accepted: `${ready.length - refused.length} of ${ready.length}`, largestPathErrorMm: far, brushHeadFilamentSteps: steps, refused };
}
const right = rows.filter((r) => r.got === r.expected).length, saved = "docs/evidence/slices.json", all = existsSync(saved) ? (JSON.parse(readFileSync(saved, "utf8")) as { runs: Record<string, unknown> }) : { runs: {} };
const before = all.runs[version] as { firmware?: typeof firmware } | undefined;
// Without --firmware the last firmware result stays.
firmware ??= before?.firmware;
all.runs[version] = { slicer: `Snapmaker Orca ${version}`, asExpected: `${right} of ${rows.length}`, accepted: rows.filter((r) => r.got === "accept").length, refusedWithAReason: rows.filter((r) => r.got === "refuse").length, firmware, rows };
writeFileSync(saved, `${JSON.stringify({ what: "Parts and slicer settings a U1 owner might bring. The expected answer was written down before the first run. Every accepted file was burned and polished and passed the safety check.", ...all }, null, 1)}\n`);
for (const r of rows) if (r.got !== r.expected) console.log(`  ${r.name}: expected ${r.expected}, got ${r.got}. ${r.reason}`);
console.log(`\n${right} of ${rows.length} as expected.${firmware ? ` Firmware accepted ${firmware.accepted}.` : ""} Saved in ${saved}.`);
process.exit(right === rows.length && !firmware?.refused.length ? 0 : 1);
