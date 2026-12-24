import { writeFileSync } from "node:fs";
import type { Part } from "../src/core/anyprinter";
import type { RGB } from "../src/core/colour";
import { defaultPicture, toneMap, type Picture, type PictureSettings } from "../src/core/image";
import { make, QUICK } from "../src/core/job";
import { outline } from "../src/core/plate";
import { checkFile } from "../src/core/safety";
import { readPicture } from "../src/cli/files";
import { costOf, ORCA, sliceInOrca } from "./orca";

/**
 * What a picture costs on a U1: the same picture as coloured plastic in the top of a plate, and as a brush step on a plain one.
 * Both plates come out of the slicer with its stock settings. usage: npm run cost     needs Docker and the slicer image from `npm run slices`, about 3 minutes
 */
const THICK = 2.4, CELL = 0.6, INLAY_LAYERS = [1, 3], INKS: RGB[] = [[222, 196, 160], [170, 128, 88], [112, 74, 44], [58, 36, 22]];
type Point = [number, number];
type Placed = { picture: Picture; size: number; x: number; y: number; mode: "photo" | "line"; oval?: boolean };

/** The picture in `inks` flat shades, as strips of plastic one cell high. Shade 0 is the plate itself. */
function inlay(all: Placed[], inks: number, deep: number): Part[] {
  const strips: Point[][][] = Array.from({ length: inks }, () => []);
  for (const p of all) {
    const g = toneMap(p.picture, { ...defaultPicture, sharpen: false, size: p.size, cx: p.x, cy: p.y, mode: p.mode, oval: p.oval ?? false } satisfies PictureSettings), w = Math.floor(p.size / CELL), h = Math.floor((g.h * g.cell) / CELL);
    const shade = (i: number, j: number) => { let s = 0, n = 0; for (let y = j * CELL; y < (j + 1) * CELL - 1e-6; y += g.cell) for (let x = i * CELL; x < (i + 1) * CELL - 1e-6; x += g.cell) { const v = g.data[Math.round(y / g.cell) * g.w + Math.round(x / g.cell)]; if (v !== undefined) { s += v; n++; } } return n ? Math.min(inks - 1, Math.floor((s / n) * inks)) : 0; };
    for (let j = 0; j < h; j++) for (let i = 0; i < w;) {
      const s = shade(i, j); let k = i + 1; while (k < w && shade(k, j) === s) k++;
      // A hair of overlap, so the strips of one shade become one piece
      if (s) { const x0 = g.x0 + i * CELL - 0.01, x1 = g.x0 + k * CELL + 0.01, y0 = g.y0 + j * CELL - 0.01, y1 = g.y0 + (j + 1) * CELL + 0.01; strips[s].push([[x0, y0], [x1, y0], [x1, y1], [x0, y1]]); }
      i = k;
    }
  }
  return strips.flatMap((s, n) => (s.length ? [{ name: `shade ${n}`, kind: "normal_part", outline: s[0], more: s.slice(1), from: THICK - deep * 0.2, to: THICK, settings: { extruder: String(n + 1) } } satisfies Part] : []));
}

const shape = (n: string) => readPicture(`samples/shapes/${n}.png`), move = (o: Point[], x: number, y: number): Point[] => o.map(([a, b]) => [a + x, b + y]);
const plate = (o: Point[], more: Point[][] = []): Part => ({ name: "plate", kind: "normal_part", outline: o, more, from: 0, to: THICK, settings: { extruder: "1" } });
// The order HeatBrush reads a set in: from the back left to the front right
const spots: Point[] = [[-34, 38], [34, 38], [-34, 0], [34, 0], [-34, -38], [34, -38]], tags = spots.map(([x, y]) => move(outline("tag", 60) as Point[], x, y)), marks = ["star", "heart", "moon", "leaf", "paw", "snowflake"];
// As the tool starts with it: the longer side is 60 mm
const dog = readPicture("samples/dog.jpg"), fits = (side: number) => side * Math.min(1, dog.width / dog.height);
const jobs: { name: string; how: "shine" | "burn"; inks: number; plate: Part; pictures: Placed[]; quick?: boolean }[] = [
  { name: "A star on a round 70 mm plate", how: "shine", inks: 2, plate: plate(outline("coaster", 70) as Point[]), pictures: [{ picture: shape("star"), size: 40, x: 0, y: 0, mode: "line" }] },
  { name: "Six tags, a different shape on each", how: "shine", inks: 2, plate: plate(tags[0], tags.slice(1)), pictures: marks.map((m, i) => ({ picture: shape(m), size: 22, x: spots[i][0], y: spots[i][1], mode: "line" })) },
  { name: "A photo, 60 mm tall, on a 90 mm coaster", how: "burn", inks: 4, plate: plate(outline("coaster", 90) as Point[]), pictures: [{ picture: dog, size: fits(60), x: 0, y: 0, mode: "photo" }] },
  { name: "The same photo in quick mode", how: "burn", inks: 4, quick: true, plate: plate(outline("coaster", 90) as Point[]), pictures: [{ picture: dog, size: fits(QUICK.size), x: 0, y: 0, mode: "photo", oval: true }] },
];

const round = (v: number, n = 10) => Math.round(v * n) / n;
const rows = jobs.map((j, n) => {
  const sliced = sliceInOrca(`out/cost/${n}-plain`, j.name, [j.plate], [INKS[0]]), plain = costOf(sliced), size = j.pictures[0].size;
  const job = make(j.pictures.map((p) => p.picture), sliced, { size, oval: j.pictures[0].oval ?? false, mode: j.pictures[0].mode }, j.how === "shine" ? { shine: true } : j.quick ? { brush: { slowest: QUICK.slowest } } : {}), check = checkFile(job.output, sliced);
  if (!check.safe || !check.contactMm) throw new Error(`${j.name}: ${check.findings.filter((f) => !f.ok).map((f) => f.detail).join(" ") || "nothing was brushed"}`);
  const colours = Object.fromEntries(INLAY_LAYERS.map((deep) => {
    const c = costOf(sliceInOrca(`out/cost/${n}-inlay-${deep}`, j.name, [j.plate, ...inlay(j.pictures, j.inks, deep)], INKS.slice(0, j.inks)));
    return [`${deep}`, { ...c, moreMinutes: Math.round(c.minutes - plain.minutes), moreGrams: round(c.grams - plain.grams, 100) }];
  }));
  const row = { picture: j.name, plain: { minutes: plain.minutes, grams: plain.grams }, inColours: { spools: j.inks, layers: colours }, withHeatBrush: { how: j.how, spools: 1, headChanges: 2, moreMinutes: Math.round(job.plan.brushSeconds / 60), moreGrams: 0, rulesPassed: `${check.findings.filter((f) => f.ok).length} of ${check.findings.length}` } };
  console.log(JSON.stringify(row)); return row;
});
writeFileSync("docs/evidence/cost.json", `${JSON.stringify({ command: "npm run cost", slicer: ORCA, settings: "0.20mm Standard for the 0.4 nozzle, generic PLA, prime tower on: the stock settings", note: "Minutes are the slicer's estimate and the time of the brush strokes. Heating up is in neither. The slicer's estimate for the same plate moves by about 0.1 minutes from run to run, so what a picture adds is in whole minutes. The colours are flat areas in the top 1 or 3 layers.", rows }, null, 1)}\n`);
