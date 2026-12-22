import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { PNG } from "pngjs";
import { woodGrain } from "../src/core/grain";
import { readPicture } from "../src/cli/files";
import type { RGB } from "../src/core/colour";
import { readSliced } from "../src/core/gcode";
import { sample, type Grid } from "../src/core/grid";
import { publishedProfile as P } from "../src/core/heat";
import { burn, centre, shine } from "../src/core/job";
import { coverFrom, FILAMENTS, paintGloss, PASS, secondFrom } from "../src/core/gloss";
import { likeGrid } from "../src/core/grid";
import { strokesFromFile } from "../src/core/readback";
import { addDose, shadesFrom } from "../src/core/render";
import type { Stroke } from "../src/core/plan";

/** Makes the pictures and strokes the website shows, all from written print files: tsx scripts/site-data.ts */
const OUT = "src/site/data/", SIZE = 640;
mkdirSync(OUT, { recursive: true });
mkdirSync("out/site", { recursive: true });
const plate = readSliced(readFileSync("tests/fixtures/plaque-70.gcode", "utf8"));
let mask = plate.mask, grain = woodGrain(mask);
const pictures = (JSON.parse(readFileSync("docs/evidence/pictures.json", "utf8")) as { pictures: { picture: string; widthMm: number }[] }).pictures;

function draw(name: string, colour: (x: number, y: number, grain: number) => RGB, W = SIZE, H = SIZE): void {
  const png = new PNG({ width: W, height: H });
  let i0 = mask.w, i1 = 0, j0 = mask.h, j1 = 0;
  mask.data.forEach((v, n) => { if (v) { const i = n % mask.w, j = Math.floor(n / mask.w); i0 = Math.min(i0, i); i1 = Math.max(i1, i); j0 = Math.min(j0, j); j1 = Math.max(j1, j); } });
  for (let py = 0; py < H; py++) for (let px = 0; px < W; px++) {
    const fi = i0 + (px / (W - 1)) * (i1 - i0), fj = j1 - (py / (H - 1)) * (j1 - j0), n = Math.round(fj) * mask.w + Math.round(fi), o = (py * W + px) * 4;
    if (!mask.data[n]) continue;
    colour(mask.x0 + fi * mask.cell, mask.y0 + fj * mask.cell, grain[n]).forEach((c, k) => { png.data[o + k] = Math.min(255, c); });
    png.data[o + 3] = 255;
  }
  writeFileSync(`out/site/${name}.png`, PNG.sync.write(png));
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", `out/site/${name}.png`, "-c:v", "libwebp", "-quality", "78", `${OUT}${name}.webp`]);
}
function* each({ data, count }: { data: Float32Array; count: number }): Generator<Stroke> { for (let i = 0; i < count; i++) { const [x1, y1, x2, y2, speed] = data.subarray(i * 5, i * 5 + 5); yield { x1, y1, x2, y2, speed }; } }
const burned = (shade: Grid) => (x: number, y: number, k: number): RGB => P.colour(sample(shade, x, y)).map((c) => c * k) as RGB;

for (const { picture, widthMm } of pictures) {
  const pic = readPicture(`samples/${picture}.jpg`), job = burn(pic, plate, { size: widthMm });
  draw(picture, burned(shadesFrom(each(strokesFromFile(job.output)), mask, 300, P)));
  if (picture !== "dog") continue;
  for (const [name, j] of [["plain", burn(pic, plate, { size: widthMm }, { correct: false })], ["planned", job]] as const) {
    const got = shadesFrom(each(strokesFromFile(j.output)), mask, 300, P);
    draw(`dog-${name}`, burned(got));
    // Where the shade is off: orange is too dark, blue is too light, full colour at 8 Delta E.
    draw(`dog-${name}-error`, (x, y) => {
      const e = Math.max(-1, Math.min(1, ((sample(got, x, y) - sample(j.want, x, y) * j.plan.darkest) * P.maxDeltaE) / 8)), to: RGB = e > 0 ? [217, 84, 30] : [43, 91, 158];
      return [243, 246, 249].map((c, k) => c + (to[k] - c) * Math.abs(e)) as RGB;
    });
  }
}

// The portrait that burns on the home page: x1 y1 x2 y2 in 1/100 mm from the corner of the 70 mm plate, speed in 1/100 mm/s.
const s = strokesFromFile(burn(readPicture("samples/pearl.jpg"), plate, { size: 50.7, oval: true }, { slowest: 1.8 }).output), pack = new Uint16Array(s.data.length), mid = centre(mask), corner = { x: mid.x - 35, y: mid.y - 35 };
s.data.forEach((v, i) => { const k = i % 5; pack[i] = Math.round((k === 4 ? v : v - (k % 2 ? mask.y0 : mask.x0)) * 100); });
writeFileSync(`${OUT}portrait.bin`, new Uint8Array(pack.buffer));
console.log(corner, s.count, s.temp, Math.round(s.seconds), pack.length * 2);

// The test plate, as its print file would burn it.
mask = readSliced(readFileSync("tests/fixtures/test-plate.gcode", "utf8")).mask; grain = woodGrain(mask);
draw("test-plate", burned(shadesFrom(each(strokesFromFile(readFileSync("samples/ready/test-plate.gcode", "utf8"))), mask, 300, P)), 960, 384);

// Polished plates: where the brush passed in each shine file, as a grey picture the home page lights itself.
const covers = (list: Stroke[]) => { const d = likeGrid(mask); addDose(d, list.map((m) => ({ ...m, speed: PASS })), 300); return coverFrom(d.data); };
const coverOf = (text: string) => covers([...each(strokesFromFile(text))]);
/** Both pictures of a two-in-one plate, apart */
const bothOf = (text: string) => { const s = strokesFromFile(text), all = [...each(s)], n = secondFrom(s); return [covers(all.slice(0, n)), covers(all.slice(n))] as const; };
const plain = readSliced(readFileSync("tests/fixtures/pla-plaque-70.gcode", "utf8"));
mask = plain.mask; grain = woodGrain(mask);
for (const name of ["snowflake", "star", "heart", "moon", "paw", "leaf"]) {
  const cover: Grid = { ...mask, data: coverOf(shine(readPicture(`samples/shapes/${name}.png`), plain, { size: 58 }).output) };
  draw(`shine-${name}`, (x, y) => { const v = sample(cover, x, y) * 255; return [v, v, v]; });
}

for (const [a, b] of [["shapes/heart", "shapes/star"], ["shapes/snowflake", "shapes/leaf"], ["words/yes", "words/no"]]) {
  const both = bothOf(shine(readPicture(`samples/${a}.png`), plain, { size: 58 }, {}, readPicture(`samples/${b}.png`)).output);
  both.forEach((data, k) => { const cover: Grid = { ...mask, data }; draw(`two-${[a, b][k].split("/")[1]}`, (x, y) => { const v = sample(cover, x, y) * 255; return [v, v, v]; }); });
}

// The ready files, each drawn from the file itself.
const wide = 720;
for (const [name, fixture, paint] of [["shine-test", "pla-test-plate", "Orange"], ["shine-snowflake", "pla-plaque-70", "Blue"], ["shine-tags", "pla-tags-60-x6", "Red"], ["shine-two", "pla-plaque-70", "Red"], ["wood-qr", "plaque-70", ""], ["test-plate", "test-plate", ""], ["quick-portrait", "plaque-70", ""], ["wood-tags", "tags-60-x6", ""], ["wood-coasters", "coasters-90-x4", ""]] as const) {
  mask = readSliced(readFileSync(`tests/fixtures/${fixture}.gcode`, "utf8")).mask; grain = woodGrain(mask);
  const text = readFileSync(`samples/ready/${name}.gcode`, "utf8"), c = centre(mask), high = Math.round((wide * c.height) / c.width);
  if (!paint) { draw(`ready-${name}`, burned(shadesFrom(each(strokesFromFile(text)), mask, 300, P)), wide, high); continue; }
  const px = new Uint8ClampedArray(mask.w * mask.h * 4); const two = name === "shine-two" ? bothOf(text) : undefined;
  const cover = two ? two[0] : coverOf(text), light = two ? { x: 0.47, y: 0.95 } : { x: 0.42, y: 0.6 };
  paintGloss(px, mask, cover, FILAMENTS[paint], light, 0, mask.h - 1, two?.[1]);
  // Six small tags: each column is held in the light in turn, so no shape stays in the dark.
  if (name === "shine-tags") for (const [x, a, b] of [[0.27, 0, 0.5], [0.73, 0.5, 1]] as const) { const lit = new Uint8ClampedArray(px.length); paintGloss(lit, mask, cover, FILAMENTS[paint], { x, y: 0.55 }, 0, mask.h - 1); for (let j = 0; j < mask.h; j++) { const from = (j * mask.w + Math.round(a * mask.w)) * 4, to = (j * mask.w + Math.round(b * mask.w)) * 4; px.set(lit.subarray(from, to), from); } }
  draw(`ready-${name}`, (x, y) => { const o = ((mask.h - 1 - Math.round((y - mask.y0) / mask.cell)) * mask.w + Math.round((x - mask.x0) / mask.cell)) * 4; return [px[o], px[o + 1], px[o + 2]]; }, wide, high);
}
