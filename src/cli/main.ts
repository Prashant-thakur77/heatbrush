import { readFileSync, writeFileSync } from "node:fs";
import { basename } from "node:path";
import { parseArgs } from "node:util";
import { PNG } from "pngjs";
import { sliceText } from "../core/threemf";
import { centre, make, QUICK, VERSION } from "../core/job";
import { QR_SQUARE, qrCode } from "../core/qr";
import { checkFile } from "../core/safety";
import { notesFor, readSliced, type SlicedPrint } from "../core/gcode";
import { planTestPlate } from "../core/testplate";
import { planShineTest, SHINE } from "../core/shine";
import { writeBrushed } from "../core/block";
import { plateStl, SHAPES, type Shape } from "../core/plate";
import { shadesFrom } from "../core/render";
import { loadProfile, type SavedProfile } from "../core/calibrate";
import { publishedProfile } from "../core/heat";
import { profileProblems } from "../core/profile";
import { readPicture } from "./files";
import { nameFor, send } from "./send";
import { strokesFromFile } from "../core/readback";
import { printRecord } from "../core/record";

const HELP = `heatbrush ${VERSION}  Draw on a finished print with an empty, hot Snapmaker U1 head.

  heatbrush burn <picture...> <sliced.gcode> -o out.gcode   burn pictures into wood PLA
      --size 60        width of the picture, mm
      --mode photo     photo or line
      --temp 300       brush temperature, 200 to 300 C
      --slowest 1.5    slowest speed, mm/s (slower is darker)
      --pitch 0.4      row spacing, mm
      --oval           keep the corners bare
      --height 0       brush height from the top face, -0.1 to 0.1 mm
      --quick          smaller, lighter and in an oval: under half an hour
      --profile f.json use your own measured shades
      --preview f.png  save the predicted picture
  heatbrush shine <picture...> <sliced.gcode> -o out.gcode  polish shapes into any PLA
      --second f.png   a second picture on the same plate, seen when the light comes from the side
      --size, --height as above, --temp ${SHINE.coolest} to ${SHINE.hottest} C (default: the print's own heat)
  heatbrush qr <text> <sliced.gcode> -o out.gcode           burn a QR code into wood PLA (--size, default 1.8 mm a square)
  heatbrush check <file.gcode> [sliced.gcode]               is this file safe to print?
  heatbrush record <file.gcode> [sliced.gcode]              what was added to this file, in plain text to paste next to a photo
  heatbrush send <file.gcode> [sliced.gcode] --printer 192.168.1.20
                                                            check it, then copy it to the printer. It never starts a print
      --replace        overwrite a file with the same name
  heatbrush profile check <shades.json...> [--shared]       is this shade profile complete? --shared: fit for everyone
  heatbrush plate <${SHAPES.join("|")}> -o plate.stl        make a plate to slice (--size 70, --count 6)
  heatbrush test-plate <sliced.gcode> -o out.gcode          add the seven test patches for wood
  heatbrush shine-test <sliced.gcode> -o out.gcode          add the fifteen shine patches for any PLA

Several plates in one file: give one picture for all of them, or one each, from the back left to the front right.
Use --in-place instead of -o to write into the sliced file, for example as a post-processing script in Orca.
Head 4 must be empty and clean. Stay with the printer. Results are predictions until you print a test plate.`;

const readJson = (path: string): unknown => { try { return JSON.parse(readFileSync(path, "utf8")); } catch (e) { throw new Error(e instanceof SyntaxError ? `${path} is not readable as JSON: ${e.message}` : (e as Error).message); } };
const readProfile = (path: string): SavedProfile => { const p = readJson(path), wrong = profileProblems(p); if (wrong.length) throw new Error([`${path} cannot be used:`, ...wrong.map((w) => `  ${w}`)].join("\n")); return p as SavedProfile; };
const readGcode = (path: string): string => sliceText(readFileSync(path), path);

async function main(): Promise<number> {
  // “--height -0.05” reads as two options, so join it first.
  const args = process.argv.slice(2).reduce<string[]>((all, a) => { if (/^-\.?\d/.test(a) && all.at(-1)?.startsWith("--")) all[all.length - 1] += `=${a}`; else all.push(a); return all; }, []);
  const { values: v, positionals: [command, ...rest] } = parseArgs({
    args,
    allowPositionals: true,
    options: {
      out: { type: "string", short: "o" }, size: { type: "string" }, mode: { type: "string" }, temp: { type: "string" }, slowest: { type: "string" },
      pitch: { type: "string" }, profile: { type: "string" }, second: { type: "string" }, preview: { type: "string" }, height: { type: "string" }, oval: { type: "boolean" }, count: { type: "string" }, "in-place": { type: "boolean" }, quick: { type: "boolean" }, printer: { type: "string" }, replace: { type: "boolean" }, shared: { type: "boolean" }, help: { type: "boolean", short: "h" },
    },
  });
  const num = (s: string | undefined, fallback: number) => { const n = s === undefined ? fallback : Number(s); if (!Number.isFinite(n)) throw new Error(`“${s}” is not a number.`); return n; };
  const need = (n: number, what: string) => { if (rest.length < n) throw new Error(`${what} Run “heatbrush --help” for examples.`); };
  const outPath = () => { if (v["in-place"]) return rest[rest.length - 1]; if (!v.out) throw new Error("Add -o and a file name for the result."); return v.out; };
  const save = (text: string, source: string, minutes: number) => {
    const r = checkFile(text, source);
    if (!r.safe) { console.error("Not safe to print, so nothing was saved:"); for (const f of r.findings) if (!f.ok) console.error(`  ${f.rule}: ${f.detail}`); return 1; }
    writeFileSync(outPath(), text);
    console.log(`Saved ${outPath()}: ${Math.ceil(minutes)} min of brushing, ${(r.contactMm / 1000).toFixed(1)} m, all ${r.findings.length} safety checks passed.`);
    return 0;
  };

  const tell = (p: SlicedPrint, kind: "burn" | "shine") => { for (const w of notesFor(p.warnings, kind)) console.error(`Note: ${w}`); };

  if (v.help || !command) { console.log(HELP); return command || v.help ? 0 : 2; }
  if (command === "shine") {
    need(2, "Give a picture and a sliced file.");
    const source = readGcode(rest[rest.length - 1]);
    const job = make(rest.slice(0, -1).map(readPicture), source, v.size ? { size: num(v.size, 60) } : {}, { shine: true, second: v.second ? readPicture(v.second) : undefined, brush: { trim: num(v.height, 0), ...(v.temp ? { temp: num(v.temp, 0) } : {}) } });
    tell(job.print, "shine");
    return save(job.output, source, job.plan.brushSeconds / 60);
  }
  if (command === "qr") {
    need(2, "Give a text and a sliced file.");
    const source = readGcode(rest[1]), code = qrCode(rest[0]), size = num(v.size, Math.ceil(code.squares * 1.8));
    if (size / code.squares < QR_SQUARE) throw new Error(`Each square would be ${(size / code.squares).toFixed(1)} mm wide. Use --size ${Math.ceil(code.squares * QR_SQUARE)} or more, or a shorter text.`);
    const job = make([code.picture], source, { size, mode: "line" }, { brush: { trim: num(v.height, 0) } }), top = centre(job.print.mask);
    if (size > Math.min(top.width, top.height)) throw new Error(`The code is ${size} mm wide and the plate ${Math.round(Math.min(top.width, top.height))} mm. Use a larger plate or a shorter text.`);
    tell(job.print, "burn");
    return save(job.output, source, job.plan.brushSeconds / 60);
  }
  if (command === "burn") {
    need(2, "Give a picture and a sliced file.");
    if (v.mode && v.mode !== "photo" && v.mode !== "line") throw new Error("Mode is photo or line.");
    const source = readGcode(rest[rest.length - 1]);
    const saved = v.profile ? readProfile(v.profile) : undefined;
    const profile = saved ? loadProfile(saved) : publishedProfile;
    const all = rest.slice(0, -1).map(readPicture), picture = all[0];
    const job = make(all, source, { size: num(v.size, v.quick ? QUICK.size * Math.min(1, picture.width / picture.height) : 60), oval: v.oval ?? v.quick ?? false, mode: (v.mode as "photo" | "line") ?? "photo" }, { brush: { temp: num(v.temp, 300), slowest: num(v.slowest, v.quick ? QUICK.slowest : 1.5), trim: num(v.height, profile === publishedProfile ? 0 : saved?.trim ?? 0), pitch: num(v.pitch, 0.4), profile } });
    tell(job.print, "burn");
    if (v.preview) {
      const g = shadesFrom(job.plan.runs.flat(), job.want, job.plan.settings.temp, profile);
      const png = new PNG({ width: g.w, height: g.h });
      for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) png.data.set([...profile.colour(g.data[(g.h - 1 - y) * g.w + x]), 255], (y * g.w + x) * 4);
      writeFileSync(v.preview, PNG.sync.write(png));
    }
    return save(job.output, source, job.plan.brushSeconds / 60);
  }
  if (command === "check") {
    need(1, "Give a file to check.");
    const r = checkFile(readGcode(rest[0]), rest[1] ? readGcode(rest[1]) : undefined);
    for (const f of r.findings) console.log(`${f.ok ? "ok  " : "FAIL"} ${f.rule}${f.ok ? "" : `: ${f.detail}${f.line ? ` (line ${f.line})` : ""}`}`);
    console.log(r.safe ? `${basename(rest[0])} passed.` : `${basename(rest[0])} is not safe to print.`);
    if (!rest[1]) console.log("Not checked: whether the sliced part was changed. Add the sliced file to check that too.");
    return r.safe ? 0 : 1;
  }
  if (command === "record") {
    need(1, "Give a finished file.");
    const text = readFileSync(rest[0], "utf8");
    console.log(await printRecord(basename(rest[0]), text, strokesFromFile(text), checkFile(text, rest[1] ? readGcode(rest[1]) : undefined)));
    return 0;
  }
  if (command === "send") {
    need(1, "Give a finished file.");
    if (!v.printer) throw new Error("Add --printer and the address on the U1's screen, for example --printer 192.168.1.20.");
    const { path, bytes, empty } = await send({ name: nameFor(rest[0]), text: readFileSync(rest[0], "utf8"), sliced: rest[1] ? readGcode(rest[1]) : undefined }, v.printer, { replace: v.replace, key: process.env.HEATBRUSH_KEY });
    console.log(`Safety check passed. Sent ${path} (${(bytes / 1e6).toFixed(1)} MB). Nothing is printing yet.`);
    if (empty) console.log("The printer sees no filament in head 4.");
    console.log("At the printer: head 4 empty, clean and calibrated. Then choose the file on the screen and stay with it.");
    return 0;
  }
  if (command === "profile") {
    if (rest[0] !== "check" || rest.length < 2) throw new Error("Use it like this: heatbrush profile check shades.json");
    let bad = 0;
    for (const f of rest.slice(1)) {
      const wrong = profileProblems(readJson(f), v.shared);
      if (wrong.length) { bad++; console.error(`${f}:`); for (const w of wrong) console.error(`  ${w}`); }
      else { const p = readJson(f) as SavedProfile, d = p.points.map((q) => q.deltaE); console.log(`${f}: fine. “${p.name}”, ${p.points.length} patches at ${p.temp} °C, colour change ${Math.min(...d)} to ${Math.max(...d)}.`); }
    }
    return bad ? 1 : 0;
  }
  if (command === "plate") {
    need(1, "Give a shape.");
    if (!SHAPES.includes(rest[0] as Shape)) throw new Error(`Shapes: ${SHAPES.join(", ")}.`);
    writeFileSync(outPath(), plateStl(rest[0] as Shape, rest[0] === "test" ? 80 : num(v.size, 70), 3, num(v.count, 1)));
    console.log(`Saved ${v.out}. Slice it in Snapmaker Orca for the U1, on head 1, 2 or 3.`);
    return 0;
  }
  if (command === "test-plate") {
    need(1, "Give the sliced test plate.");
    const source = readGcode(rest[0]);
    const print = readSliced(source);
    const plan = planTestPlate(print, { temp: num(v.temp, 300) });
    tell(print, "burn");
    return save(writeBrushed(print, plan, VERSION), source, plan.brushSeconds / 60);
  }
  if (command === "shine-test") {
    need(1, "Give the sliced test plate.");
    const source = readGcode(rest[0]), print = readSliced(source), plan = planShineTest(print, v.temp ? num(v.temp, 0) : undefined);
    tell(print, "shine");
    return save(writeBrushed(print, plan, VERSION), source, plan.brushSeconds / 60);
  }
  throw new Error(`Unknown command “${command}”. Run “heatbrush --help”.`);
}

try { process.exitCode = await main(); } catch (e) { console.error((e as Error).message); process.exitCode = 2; }
