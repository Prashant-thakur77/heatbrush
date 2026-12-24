import { readFileSync, writeFileSync } from "node:fs";
import jsQR from "jsqr";
import { PNG } from "pngjs";
import { launch } from "./browser";
import { qrCode } from "../src/core/qr";
import { SHINE_TEST } from "../src/core/shine";
import { patchCentre, TEST_PLATE } from "../src/core/testplate";

/** One A4 page to keep next to the printer: public/test-card.pdf. Both plates are drawn at their real size from the same numbers the tool prints them with. */
const THREAD = "https://forum.snapmaker.com/t/45504";
const font = (f: string) => `data:font/woff2;base64,${readFileSync(`public/fonts/${f}.woff2`, "base64")}`;
const text = (x: number, y: number, s: string | number, extra = "") => `<text x="${x}" y="${y}" ${extra}>${s}</text>`;

const plate = (inside: string, above: string, below: string) => `<svg viewBox="-9 -5 98 44" class="plate"><rect width="80" height="32" rx=".5" fill="#fbf6ec" stroke="#2c0c36" stroke-width=".25"/>${inside}${above}${below}</svg>`;
const S = SHINE_TEST, shine = plate(
  S.heights.flatMap((_, d) => S.speeds.map((_, a) => `<rect x="${40 + (a - 2) * S.stepX - S.patch / 2}" y="${16 + (d - 1) * S.stepY - S.patch / 2}" width="${S.patch}" height="${S.patch}" fill="#ff6236" opacity="${0.85 - d * 0.22}"/>`)).join(""),
  S.speeds.map((v, a) => text(40 + (a - 2) * S.stepX, -1.4, v)).join("") + text(-1.5, -1.4, "mm/s", 'text-anchor="end"'),
  S.heights.map((h, d) => text(-1.5, 16 + (d - 1) * S.stepY + 1, h || "0", 'text-anchor="end"')).join("") + text(40, 36.6, "Rows: brush height in mm from the top face"));
const T = TEST_PLATE, up = (y: number) => 16 - y, brown = ["#3f2413", "#5d3a20", "#7b5230", "#9a7048", "#b58d62", "#ccab80", "#e4cda6"];
const wood = plate(
  T.speeds.map((_, i) => `<rect x="${40 + patchCentre(i).x - T.patch / 2}" y="${up(patchCentre(i).y) - T.patch / 2}" width="${T.patch}" height="${T.patch}" fill="${brown[i]}"/>`).join("")
  + T.gaps.map((g, i) => [g / 2, -g / 2].map((d) => `<path d="M${40 + patchCentre(i).x - 3} ${up(T.gapsY + d)}h6" stroke="#3f2413" stroke-width=".7"/>`).join("")).join("")
  + T.heights.map((_, i) => `<path d="M${40 + (i - 2) * T.heightsStep - T.heightsLength / 2} ${up(T.heightsY)}h${T.heightsLength}" stroke="#3f2413" stroke-width=".9"/>`).join(""),
  T.speeds.map((v, i) => text(40 + patchCentre(i).x, -1.4, v)).join("") + text(-1.5, -1.4, "mm/s", 'text-anchor="end"'),
  T.heights.map((h, i) => text(40 + (i - 2) * T.heightsStep, 35, h > 0 ? `+${h}` : h)).join("") + text(-1.5, 35, "mm", 'text-anchor="end"')
  + text(-1.5, up(6) + 1, "A", 'text-anchor="end" font-weight="700"') + text(-1.5, up(-8) + 1, "B", 'text-anchor="end" font-weight="700"') + text(-1.5, up(T.heightsY) + 1, "C", 'text-anchor="end" font-weight="700"'));

const code = qrCode(THREAD), { width, data } = code.picture, step = width / code.squares;
const dark = Array.from({ length: code.squares ** 2 }, (_, n) => n).filter((n) => data[(Math.floor((Math.floor(n / code.squares) + 0.5) * step) * width + Math.floor((n % code.squares + 0.5) * step)) * 4] === 0);
const qr = `<svg viewBox="0 0 ${code.squares} ${code.squares}" class="qr" shape-rendering="crispEdges"><path d="${dark.map((n) => `M${n % code.squares} ${Math.floor(n / code.squares)}h1v1h-1z`).join("")}"/></svg>`;

const box = (s: string) => `<li><i></i><span>${s}</span></li>`;
const html = `<!doctype html><html lang="en"><meta charset="utf-8"><title>HeatBrush test card</title><style>
@font-face { font-family: Archivo; src: url(${font("archivo")}); font-weight: 100 900; font-stretch: 62% 80%; } @font-face { font-family: Hanken; src: url(${font("hanken")}); font-weight: 400 700; }
@page { size: A4; margin: 0 } * { box-sizing: border-box; margin: 0; padding: 0 } body { width: 210mm; height: 297mm; padding: 12mm 13mm; font: 9.6pt/1.4 Hanken; color: #2c0c36; background: #fff }
h1, h2 { font-family: Archivo; font-stretch: 70%; font-weight: 800; word-spacing: .12em; line-height: 1 } h1 { font-size: 31pt } h2 { font-size: 16pt; margin-bottom: 2.6mm }
.top { display: flex; justify-content: space-between; align-items: end; border-bottom: 1mm solid #ff6236; padding-bottom: 4mm } .top p { max-width: 84mm }
section { margin-top: 6mm } ul, ol { list-style: none } .two { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0 8mm } .check li { display: flex; gap: 2.6mm; margin-bottom: 1.8mm } .check i { flex: none; width: 4mm; height: 4mm; border: .35mm solid #2c0c36; border-radius: .6mm; margin-top: .3mm }
.plate { width: 98mm; height: 44mm; display: block; margin-left: -4mm } .plate text { font: 600 2.5px Hanken; text-anchor: middle; fill: #2c0c36 } .plate text[text-anchor=end] { text-anchor: end } ol { counter-reset: n; margin-top: 1mm } ol li { counter-increment: n; padding-left: 5.4mm; position: relative; margin-bottom: 1.2mm } ol li::before { content: counter(n); position: absolute; left: 0; font-weight: 700; color: #c23a12 }
.stop { background: #2c0c36; color: #fff3e2; border-radius: 2mm; padding: 4mm 5mm } .stop h2 { color: #ffb52e } .stop p + p { margin-top: 1.2mm }
.send { display: grid; grid-template-columns: 1fr 33mm; gap: 8mm; align-items: center } .lines { display: grid; grid-template-columns: 1fr 1fr; gap: 6mm 6mm; margin-top: 5mm } .lines p { border-top: .25mm solid #2c0c36; padding-top: .8mm; font-size: 8pt } .qr { width: 33mm; height: 33mm; display: block } small { font-size: 8pt }
</style><body>
<div class="top"><h1>HeatBrush<br>test card</h1><p><b>Nobody has printed one of these plates yet.</b> Yours can be the first. Any PLA takes about 12 minutes after start-up, wood PLA a little longer. You do this at your own risk.</p></div>
<section><h2>Get head 4 ready</h2><ul class="check two">
${[ "Head 4 has no filament in it, and nothing feeds it", "It has a 0.4 mm nozzle", "The nozzle was heated to the brush heat and brushed clean, until nothing comes off", "The head offsets were calibrated after cleaning", "The filament is in head 1", "The build plate is clean and nothing lies on the bed", "A window is open or a fan pulls the air out. No children or pets in the room", "You can stay until it is done" ].map(box).join("")}</ul></section>
<section class="two"><div><h2>Shine test: any PLA</h2>${shine}<ol><li>Mark the front left corner before you lift the plate. Turned around, it looks the same.</li><li>Tilt it under a lamp. Find the square that shines most. Run a fingernail over it: no groove is right.</li><li>Take one photo with the lamp in the squares.</li></ol><p><small>File: shine-test.gcode. Brush at 220 °C.</small></p></div>
<div><h2>Burn test: wood PLA</h2>${wood}<ol><li><b>A</b> shows how dark each speed burns. Slow is dark.</li><li><b>B</b> shows how close two lines can be before they run together.</li><li><b>C</b> finds the height of head 4: pick the line that is dark and leaves no groove.</li><li>Take a photo from straight above, in daylight, no flash.</li></ol><p><small>File: test-plate.gcode. Brush at 300 °C.</small></p></div></section>
<section class="stop"><h2>While the brush works</h2><p><b>Do not press Pause.</b> The U1 will not go on with an empty head. Cancel instead: the plate is finished already.</p><p><b>After a power cut, do not choose to continue.</b> Cancel and start with a new plate.</p><p><b>Smoke or a burning smell?</b> Cancel: that lifts the head and turns the heaters off. Cut the power at once only if the head does not move or you see a flame. Never touch head 4 while it is hot.</p></section>
<section class="send"><div><h2>Write it down, then send it</h2><p>Photograph the plate next to this card and reply in our forum thread. The code opens it. Bad results help as much as good ones.</p><div class="lines"><p>Filament and colour</p><p>U1 firmware version</p><p>Best square or line</p><p>Anything odd</p></div></div>${qr}</section>
</body></html>`;

const browser = await launch(), page = await browser.newPage({ viewport: { width: 794, height: 1123 }, deviceScaleFactor: 2 });
await page.setContent(html); await page.evaluate(() => document.fonts.ready);
const shot = PNG.sync.read(await page.screenshot({ path: "out/test-card.png" })), tall = await page.evaluate(() => Math.max(...[...document.querySelectorAll("section")].map((s) => s.getBoundingClientRect().bottom)));
await page.pdf({ path: "public/test-card.pdf", preferCSSPageSize: true, printBackground: true });
await browser.close();
const read = jsQR(new Uint8ClampedArray(shot.data), shot.width, shot.height)?.data;
if (read !== THREAD) throw new Error(`The code on the card reads as ${read}.`);
if (tall > 1123 - 30) throw new Error(`The card is too long for one page: ${Math.round(tall)} of 1123.`);
const pdf = readFileSync("public/test-card.pdf", "latin1"), sheets = (pdf.match(/\/Type\s*\/Page\b/g) ?? []).length;
if (sheets !== 1) throw new Error(`The card has ${sheets} pages.`);
// The day it was made would change the file on every run.
writeFileSync("public/test-card.pdf", pdf.replace(/D:\d{14}/g, "D:20260101120000"), "latin1");
console.log(`public/test-card.pdf: one page, ends at ${Math.round(tall)} of 1123, the code opens ${read}`);
