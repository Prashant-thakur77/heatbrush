/**
 * Recomputes every number used in the docs and writes docs/evidence/.
 * npm run evidence            everything except the firmware runs (seconds)
 * npm run evidence -- --firmware   also runs Snapmaker's firmware in Docker (about a minute)
 */
import { fileURLToPath } from "node:url";
import { execFile } from "node:child_process";
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { promisify } from "node:util";
import { burn, centre, make, QUICK, shine, VERSION, type Finish } from "../src/core/job";
import { readSliced } from "../src/core/gcode";
import { checkFile } from "../src/core/safety";
import { rmsError, shadesFrom } from "../src/core/render";
import { CONTACT, DARKEST_PUBLISHED, overlapGain, publishedProfile, rate, type Profile } from "../src/core/heat";
import { readTestPhoto } from "../src/core/calibrate";
import { fakePhoto } from "./fake-photo";
import { planTestPlate } from "../src/core/testplate";
import { writeBrushed } from "../src/core/block";
import { readPicture } from "../src/cli/files";
import { broken } from "../src/core/broken";
import { planShineTest, SHINE } from "../src/core/shine";
import { pieces } from "../src/core/pieces";
import { QR_SQUARE, qrCode } from "../src/core/qr";
import { strokesFromFile } from "../src/core/readback";
import jsQR from "jsqr";
import type { PictureSettings } from "../src/core/image";

const root = fileURLToPath(new URL("..", import.meta.url));
const dir = `${root}docs/evidence/`;
mkdirSync(dir, { recursive: true });
mkdirSync(`${root}samples/ready`, { recursive: true });
mkdirSync(`${root}out`, { recursive: true });
const round = (v: number, n = 2) => Math.round(v * 10 ** n) / 10 ** n;
const save = (name: string, data: unknown) => writeFileSync(`${dir}${name}.json`, JSON.stringify(data, null, 2) + "\n");

const sliced = readFileSync(`${root}tests/fixtures/plaque-70.gcode`, "utf8");
const plate = readSliced(sliced);
const P = publishedProfile;

// 1. Eight pictures: overlap correction against the plain mapping
const pictures = readdirSync(`${root}samples`).filter((f) => f.endsWith(".jpg")).sort().map((file) => {
  const pic = readPicture(`${root}samples/${file}`);
  const size = round(Math.min(60, (60 * pic.width) / pic.height), 1);
  const [plain, corrected] = [false, true].map((correct) => {
    const job = burn(pic, plate, { size }, { correct });
    return { job, error: round(rmsError(job.want, shadesFrom(job.plan.runs.flat(), job.want, 300, P), job.plan.darkest, P)) };
  });
  const r = checkFile(corrected.job.output, sliced);
  if (file === "pearl.jpg") writeFileSync(`${root}out/pearl.gcode`, corrected.job.output);
  return { picture: file.replace(".jpg", ""), widthMm: size, plainError: plain.error, correctedError: corrected.error, lowerBy: `${Math.round((1 - corrected.error / plain.error) * 100)}%`, brushMinutes: round(corrected.job.plan.brushSeconds / 60, 1), metres: round(corrected.job.plan.contactMm / 1000, 1), safe: r.safe };
});
const quick = readdirSync(`${root}samples`).filter((f) => f.endsWith(".jpg")).map((file) => {
  const pic = readPicture(`${root}samples/${file}`);
  const job = burn(pic, plate, { size: QUICK.size * Math.min(1, pic.width / pic.height), oval: true }, { slowest: QUICK.slowest });
  if (file === "pearl.jpg") writeFileSync(`${root}samples/ready/quick-portrait.gcode`, job.output);
  return job.plan.brushSeconds / 60;
});
const drop = pictures.map((p) => 1 - p.correctedError / p.plainError);
save("pictures", {
  what: "Colour error (RMS Delta E) between the wanted picture and the one predicted from the written file. Simulated with the published heat data, not printed.",
  baseline: "Plain mapping: each point gets the speed a large flat patch of its shade would need.",
  betterOn: `${drop.filter((d) => d > 0).length} of ${pictures.length}`, averageDrop: `${Math.round((drop.reduce((a, b) => a + b) / drop.length) * 100)}%`,
  smallestDrop: `${Math.round(Math.min(...drop) * 100)}%`, largestDrop: `${Math.round(Math.max(...drop) * 100)}%`,
  quickMinutes: { shortest: round(Math.min(...quick), 1), longest: round(Math.max(...quick), 1) }, pictures,
});

// 2. Safety check: every good file passes, every broken one is refused
const good = readFileSync(`${root}out/pearl.gcode`, "utf8");
const bad = broken(good).map((b) => { const r = checkFile(b.text, sliced); return { file: b.name, refused: !r.safe, reason: r.findings.find((f) => f.id === b.rule && !f.ok)?.detail ?? "" }; });
save("safety", { goodFilesPassed: `${pictures.filter((p) => p.safe).length} of ${pictures.length}`, brokenFilesRefused: `${bad.filter((b) => b.refused && b.reason).length} of ${bad.length}`, brokenFiles: bad });

// 3. The heat model at the U1's limit
const reach = (v: number, gain = overlapGain(0.4)) => round(P.shade((rate(300) * gain) / v) * P.maxDeltaE, 1);
const testSliced = readFileSync(`${root}tests/fixtures/test-plate.gcode`, "utf8");
const testPlan = planTestPlate(readSliced(testSliced));
writeFileSync(`${root}samples/ready/test-plate.gcode`, writeBrushed(readSliced(testSliced), testPlan, VERSION));
save("model", {
  what: "What the published data predicts for a U1 head at 300 C with rows 0.4 mm apart. A prediction, not a measurement.",
  heatRateAt300ComparedWith340: round(rate(300)), overlapGain: round(overlapGain(0.4)), together: round(rate(300) * overlapGain(0.4)),
  predictedDeltaE: Object.fromEntries([1, 1.5, 2, 3, 5, 10, 40].map((v) => [`${v} mm/s`, reach(v)])),
  // How much rests on two things nobody has measured on a U1.
  ifHeatFromRowsDoesNotAddUp: Object.fromEntries([1, 1.5].map((v) => [`${v} mm/s`, reach(v, 1)])), ifTheHotTipIs1mmWide: Object.fromEntries([1, 1.5].map((v) => [`${v} mm/s`, reach(v, overlapGain(0.4) / CONTACT)])),
  darkestPublishedColourDeltaE: round(DARKEST_PUBLISHED, 1), testPlateBrushMinutes: round(testPlan.brushSeconds / 60, 1),
  fit: JSON.parse(readFileSync(`${root}science/fit.json`, "utf8")),
});

// 4. Files that are ready to print, all on stock Snapmaker Orca settings with head 1
const shapes = ["star", "snowflake", "heart", "moon", "paw", "leaf"].map((n) => readPicture(`${root}samples/shapes/${n}.png`));
const faces = ["pearl", "dog", "hare", "mona"].map((n) => readPicture(`${root}samples/${n}.jpg`));
const fromSlicer = (text: string) => {
  const t = /estimated printing time \(normal mode\) = (?:(\d+)h )?(\d+)m/.exec(text)!, g = /filament used \[g\] = ([\d.]+)/.exec(text)!;
  return { printMinutes: Number(t[1] ?? 0) * 60 + Number(t[2]), grams: Math.ceil(Number(g[1])) };
};
const facts = (name: string, text: string, output: string, brushSeconds: number, temp: number) => {
  writeFileSync(`${root}samples/ready/${name}.gcode`, output);
  const top = readSliced(text), r = checkFile(output, text), all = pieces(top.mask);
  return { plates: all.length, plateMm: `${Math.round(all[0].width)} x ${Math.round(all[0].height)}`, ...fromSlicer(text), brushMinutes: Math.ceil(brushSeconds / 60), temp, headSwapsToTheBrush: output.match(/^T3 A0/gm)?.length ?? 0, safe: r.safe };
};
const prepare = (name: string, fixture: string, pics: typeof shapes, look: Partial<PictureSettings>, f: Finish) => {
  const text = readFileSync(`${root}tests/fixtures/${fixture}.gcode`, "utf8"), job = make(pics, text, look, f);
  return [name, facts(name, text, job.output, job.plan.brushSeconds, job.plan.settings.temp)] as const;
};
const shineSliced = readFileSync(`${root}tests/fixtures/pla-test-plate.gcode`, "utf8"), shineTest = planShineTest(readSliced(shineSliced));
const SITE = "https://heatbrush.prashantthakur.dev", site = qrCode(SITE), coaster = readFileSync(`${root}tests/fixtures/coaster-90-ironed.gcode`, "utf8");
const ready = Object.fromEntries([
  ["shine-test", facts("shine-test", shineSliced, writeBrushed(readSliced(shineSliced), shineTest, VERSION), shineTest.brushSeconds, shineTest.settings.temp)] as const,
  prepare("shine-snowflake", "pla-plaque-70", [shapes[1]], { size: 58 }, { shine: true }),
  prepare("shine-tags", "pla-tags-60-x6", shapes, {}, { shine: true }),
  ["test-plate", facts("test-plate", testSliced, readFileSync(`${root}samples/ready/test-plate.gcode`, "utf8"), testPlan.brushSeconds, testPlan.settings.temp)] as const,
  ["quick-portrait", facts("quick-portrait", sliced, readFileSync(`${root}samples/ready/quick-portrait.gcode`, "utf8"), checkFile(readFileSync(`${root}samples/ready/quick-portrait.gcode`, "utf8"), sliced).brushSeconds, 300)] as const,
  prepare("wood-tags", "tags-60-x6", shapes, { mode: "line" }, { brush: { slowest: QUICK.slowest } }),
  prepare("wood-coasters", "coasters-90-x4", faces, { size: QUICK.size, oval: true }, { brush: { slowest: QUICK.slowest } }),
  prepare("shine-two", "pla-plaque-70", [shapes[2]], { size: 58 }, { shine: true, second: shapes[0] }),
  prepare("wood-qr", "plaque-70", [site.picture], { size: Math.ceil(site.squares * 1.8), mode: "line" }, {}),
]);

// Does a burned QR code still read? Each finished file is turned back into shades and given to a scanner.
const reads = (text: string, square: number) => {
  const code = qrCode(text), job = make([code.picture], coaster, { size: code.squares * square, mode: "line" }), s = strokesFromFile(job.output);
  const g = shadesFrom(Array.from({ length: s.count }, (_, i) => { const [x1, y1, x2, y2, speed] = s.data.subarray(i * 5, i * 5 + 5); return { x1, y1, x2, y2, speed }; }), job.want, s.temp, publishedProfile), px = new Uint8ClampedArray(g.w * g.h * 4);
  for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) px.set([...publishedProfile.colour(g.data[(g.h - 1 - y) * g.w + x]), 255], (y * g.w + x) * 4);
  return jsQR(px, g.w, g.h)?.data === text;
};
const TEXTS = ["prashantthakur.dev", SITE, "WIFI:T:WPA;S:Cafe Maya;P:goodcoffee;;", "https://example.com/menu/today", "Table 4"], SQUARES = [1.2, QR_SQUARE, 1.8, 2];
const codes = SQUARES.flatMap((squareMm) => TEXTS.map((text) => ({ text, squareMm, read: reads(text, squareMm) })));
const shinyGood = readFileSync(`${root}samples/ready/shine-snowflake.gcode`, "utf8"), shinySliced = readFileSync(`${root}tests/fixtures/pla-plaque-70.gcode`, "utf8");
const shinyBad = broken(shinyGood).map((b) => { const r = checkFile(b.text, shinySliced); return { file: b.name, refused: !r.safe && r.findings.some((f) => f.id === b.rule && !f.ok) }; });
save("ready", {
  what: "Print files in samples/ready. Print time and filament come from Snapmaker Orca, brush time from the written file. None of them has been printed.",
  passed: `${Object.values(ready).filter((r) => r.safe).length} of ${Object.keys(ready).length}`,
  brokenShineFilesRefused: `${shinyBad.filter((b) => b.refused).length} of ${shinyBad.length}`, notRefused: shinyBad.filter((b) => !b.refused).map((b) => b.file),
  shine: { speed: SHINE.speed, rowsMm: SHINE.pitch }, files: ready,
  qr: { what: "QR codes read back by a scanner program from the shades the finished file should burn. Not scanned from a real plate.", readBack: `${codes.filter((c) => c.read).length} of ${codes.length}`, smallestSquareMm: SQUARES[0], advisedSquareMm: QR_SQUARE, codes },
});

// How well the app reads a photo of the test plate. The photos are drawn by a computer from known shades, so the right answers are known too.
const flatOn = [{ x: 60, y: 104 }, { x: 940, y: 104 }, { x: 940, y: 456 }, { x: 60, y: 456 }], tilted = [{ x: 90, y: 80 }, { x: 930, y: 130 }, { x: 900, y: 470 }, { x: 60, y: 440 }];
const LIGHT: Record<string, { what: string; corners: typeof tilted; light: number; lamp?: [number, number, number]; dim?: number }> = {
  straight: { what: "straight, even daylight", corners: flatOn, light: 0 }, tilted: { what: "tilted", corners: tilted, light: 0 }, uneven: { what: "one side 25% darker", corners: flatOn, light: 0.25 },
  dim: { what: "dim room", corners: flatOn, light: 0, dim: 0.55 }, warm: { what: "warm lamp", corners: flatOn, light: 0, lamp: [1, 0.86, 0.66] }, blue: { what: "blue shade", corners: flatOn, light: 0, lamp: [0.8, 0.92, 1] },
  everything: { what: "tilted, dim, warm and uneven", corners: tilted, light: 0.25, dim: 0.6, lamp: [1, 0.86, 0.66] },
};
const testPrint = readSliced(testSliced), WOODS: Record<string, Profile> = { "darkens as published": P, "darkens 40% less": { ...P, shade: (d) => 0.6 * P.shade(d) } };
const readings = Object.entries(LIGHT).flatMap(([photo, o]) => Object.entries(WOODS).map(([wood, truth]) => {
  const got = readTestPhoto(fakePhoto(testPlan, testPrint.mask, centre(testPrint.mask), truth, o.corners, { ...o, noise: 6 }), o.corners).patches;
  const patches = got.map((p) => ({ speed: p.speed, drawn: round(truth.shade(Math.min(1, (rate(300) * overlapGain(0.4)) / p.speed)) * truth.maxDeltaE, 1), read: round(p.deltaE, 1) }));
  return { photo, wood, largestError: round(Math.max(...patches.map((p) => Math.abs(p.read - p.drawn))), 1), patches };
}));
const misses = readings.flatMap((r) => r.patches.map((p) => Math.abs(p.read - p.drawn)));
save("reader", {
  what: "The photo reader of the Test plate page, tried on photos drawn by a computer from known shades. Colour change in Delta E. No real plate was photographed.",
  photos: readings.length, patches: misses.length, averageError: round(misses.reduce((a, b) => a + b) / misses.length, 1), largestError: round(Math.max(...misses), 1),
  byPhoto: Object.fromEntries(Object.entries(LIGHT).map(([k, { what }]) => [k, { what, largest: round(Math.max(...readings.filter((r) => r.photo === k).map((r) => r.largestError)), 1) }])), readings,
});

// 5. Snapmaker's own firmware, two versions, good and bad files
if (process.argv.includes("--firmware")) {
  const lines = good.split("\n");
  writeFileSync(`${root}out/too-hot.gcode`, good.replace(/^(M10[49]) S300 T3 A0/gm, "$1 S320 T3 A0"));
  writeFileSync(`${root}out/off-bed.gcode`, [...lines.slice(0, lines.indexOf("; brushing") + 1), "G1 X290 Y140 F6000", ...lines.slice(lines.indexOf("; brushing") + 1)].join("\n"));
  // What someone may do at the screen during the print: change the speed, or cancel a part.
  const insert = (text: string, at: (l: string[]) => number, ...add: string[]) => { const l = text.split("\n"), i = at(l); return [...l.slice(0, i), ...add, ...l.slice(i)].join("\n"); };
  const early = (l: string[]) => l.flatMap((t, i) => (t.startsWith(";LAYER_CHANGE") ? [i] : []))[4], midway = (l: string[]) => { const a = l.indexOf("; brushing"); return a + Math.round((l.indexOf("; brushing done") - a) / 4); };
  const three = shine(shapes[1], readFileSync(`${root}tests/fixtures/three-tags.gcode`, "utf8")).output, names = readSliced(three.replace(/; HEATBRUSH BLOCK START[\s\S]*?; HEATBRUSH BLOCK END\n/, "")).objects.map((o) => `EXCLUDE_OBJECT NAME=${o.name}`);
  const people = { "half-speed": insert(good, early, "M220 S50"), "half-speed-midway": insert(good, midway, "M220 S50"), "half-speed-not-put-back": insert(good, early, "M220 S50").replace(/^M220 S100\n/gm, ""), "three-tags": three, "one-tag-cancelled": insert(three, early, names[1]), "all-tags-cancelled": insert(three, early, ...names) };
  for (const [name, text] of Object.entries(people)) writeFileSync(`${root}out/${name}.gcode`, text);
  const run = async (name: string, version: string) => {
    const { stdout } = await promisify(execFile)(`${root}scripts/firmware.sh`, [`${root}${name}.gcode`, version]).catch((e: { stdout: string }) => e);
    return JSON.parse(stdout) as object;
  };
  const jobs = [["out/pearl", "2.2.0"], ["out/pearl", "2.1.0"], ["samples/ready/test-plate", "2.2.0"], ["samples/ready/quick-portrait", "2.2.0"], ["out/too-hot", "2.2.0"], ["out/off-bed", "2.2.0"],
    ["samples/ready/shine-test", "2.2.0"], ["samples/ready/shine-snowflake", "2.2.0"], ["samples/ready/shine-tags", "2.2.0"], ["samples/ready/wood-tags", "2.2.0"], ["samples/ready/wood-coasters", "2.2.0"], ["samples/ready/shine-two", "2.2.0"], ["samples/ready/wood-qr", "2.2.0"],
    ...Object.keys(people).map((n) => [`out/${n}`, "2.2.0"] as const)] as const;
  const results: object[] = [];
  // Two at a time: each run needs about 1 GB of memory.
  for (let i = 0; i < jobs.length; i += 2) results.push(...(await Promise.all(jobs.slice(i, i + 2).map(([n, v]) => run(n, v)))));
  save("firmware", { what: "Files run through Snapmaker's u1-klipper source in batch mode. Brush numbers come from the decoded motor steps.", runs: jobs.slice(0, -Object.keys(people).length).map(([, version], i) => ({ version, ...results[i] })),
    people: Object.fromEntries(Object.keys(people).map((n, i) => [n, results[jobs.length - Object.keys(people).length + i]])) });
}
for (const f of readdirSync(dir)) console.log(`docs/evidence/${f}`, JSON.stringify(JSON.parse(readFileSync(dir + f, "utf8"))).slice(0, 380));
