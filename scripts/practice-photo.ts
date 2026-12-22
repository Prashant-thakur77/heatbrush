import { readFileSync, writeFileSync } from "node:fs";
import jpeg from "jpeg-js";
import { readSliced } from "../src/core/gcode";
import { centre } from "../src/core/job";
import { planTestPlate } from "../src/core/testplate";
import { publishedProfile } from "../src/core/heat";
import { fakePhoto } from "./fake-photo";

/** Draws samples/practice/test-plate-photo.jpg: a computer-made photo for trying the photo reader without a printer. */
const print = readSliced(readFileSync("tests/fixtures/test-plate.gcode", "utf8"));
const w = 1200, h = 720;
const p = fakePhoto(planTestPlate(print), print.mask, centre(print.mask), publishedProfile, [{ x: 130, y: 150 }, { x: 1080, y: 110 }, { x: 1110, y: 560 }, { x: 100, y: 590 }], { light: 0.18, noise: 5, w, h });
for (let i = 0; i < w * h * 4; i += 4) if (p.data[i] === 255 && p.data[i + 1] === 255 && p.data[i + 2] === 255) { p.data[i] = 74; p.data[i + 1] = 80; p.data[i + 2] = 86; }
writeFileSync("samples/practice/test-plate-photo.jpg", jpeg.encode({ width: w, height: h, data: Buffer.from(p.data.buffer) }, 82).data);
