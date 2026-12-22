import { readFileSync } from "node:fs";
import { RULES } from "../core/safety";
import { PAGES, REPO } from "./shell";

/** Parts of the inner pages that come from saved runs, written into the page at build time. */
const saved = <T>(name: string) => JSON.parse(readFileSync(new URL(`../../docs/evidence/${name}.json`, import.meta.url), "utf8")) as T;
const NAMES: Record<string, string> = { pearl: "Girl with a Pearl Earring", dog: "A good dog", wave: "The Great Wave", hare: "Young Hare", mona: "Mona Lisa", vangogh: "Van Gogh", lincoln: "Abraham Lincoln", earth: "Earth from the Moon" };
const NEXT: Record<string, [art: string, line: string]> = { "burn": ["dog", "Burn a picture"], "how": ["spool", "See how it works"], "proof": ["owl", "See what was checked"], "guide": ["head", "Read the guide"], "questions": ["hand", "Ask something"], "testers": ["snail", "Print the test plate"], "play": ["moth", "Come and play"] };

function pictures(): string {
  const { pictures: all } = saved<{ pictures: { picture: string; plainError: number; correctedError: number; lowerBy: string; brushMinutes: number }[] }>("pictures");
  const most = 8;
  return `<table class="pairs"><thead><tr><th scope="col">Picture</th><th scope="col">Colour error, plain and planned</th><th scope="col">Lower by</th></tr></thead><tbody>${[...all].sort((a, b) => parseInt(b.lowerBy) - parseInt(a.lowerBy)).map((p) =>
    `<tr><th scope="row"><img src="/src/site/data/${p.picture}.webp" width="64" height="64" alt="" loading="lazy">${NAMES[p.picture]}</th><td><span class="bar before" style="--w:${(p.plainError / most) * 100}%"><b>${p.plainError.toFixed(2)}</b></span><span class="bar" style="--w:${(p.correctedError / most) * 100}%"><b>${p.correctedError.toFixed(2)}</b></span></td><td>${p.lowerBy}</td></tr>`).join("")}</tbody></table>`;
}
const refused = () => { const all = saved<{ brokenFiles: { file: string; reason: string }[] }>("safety").brokenFiles; return `<div class="tries" id="tries" hidden><div class="judge"><canvas data-art="owl" data-rows="60" aria-hidden="true"></canvas><b id="try-mark" aria-hidden="true">No.</b></div><div><div class="nums" id="nums" role="group" aria-label="Broken files"></div><p class="try-say" id="try-say" role="status"></p></div></div><details class="all"><summary>Read all ${all.length} as a list<span aria-hidden="true"></span></summary><ol class="refused">${all.map((b) => `<li><strong>${b.file[0].toUpperCase()}${b.file.slice(1)}</strong><span>${b.reason}</span></li>`).join("")}</ol></details>`; };
const rules = () => `<ul class="rules">${Object.values(RULES).map((r) => `<li>${r}</li>`).join("")}</ul>`;
const shades = () => `<ul class="predicted">${Object.entries(saved<{ predictedDeltaE: Record<string, number> }>("model").predictedDeltaE).map(([v, d]) => `<li><i data-shade="${d}"></i><b>${d}</b><span>${v}</span></li>`).join("")}</ul>`;
const READY: [name: string, title: string, filament: string, line: string][] = [
  ["shine-test", "Shine test", "Any PLA", "Fifteen small squares. The fastest way to see if this works."],
  ["test-plate", "Wood test plate", "Wood PLA", "Seven browns, seven pairs of lines, five heights."],
  ["shine-two", "Two in one", "Any PLA", "It should show a heart in light from the front and a star in light from the side."],
  ["shine-snowflake", "Shiny snowflake", "Any PLA", "A gloss snowflake on a matt plate."],
  ["shine-tags", "Six shiny gift tags", "Any PLA", "Star, snowflake, heart, moon, paw and leaf."],
  ["wood-qr", "QR code", "Wood PLA", "Opens this site. Make your own for a menu or your Wi-Fi."],
  ["quick-portrait", "Quick portrait", "Wood PLA", "Girl with a Pearl Earring, small and light."],
  ["wood-tags", "Six wooden gift tags", "Wood PLA", "The same six shapes, burned in."],
  ["wood-coasters", "Four coasters", "Wood PLA", "Four different pictures, one head swap."],
];
interface Ready { printMinutes: number; grams: number; brushMinutes: number; temp: number }
const time = (m: number) => (m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")} min`);
const ready = () => { const { files } = saved<{ files: Record<string, Ready> }>("ready"); return `<ul class="shelf">${READY.map(([name, title, filament, line]) => { const f = files[name]; return `<li class="on-${name}"><div class="stand"><img src="/src/site/data/ready-${name}.webp" alt="Preview: ${title.toLowerCase()}" loading="lazy"></div><h3>${title}</h3><p>${line}</p><dl><div><dt>Filament</dt><dd>${filament}, ${f.grams} g</dd></div><div><dt>Print</dt><dd>${time(f.printMinutes)}</dd></div><div><dt>Brush</dt><dd>${time(f.brushMinutes)} at ${f.temp} °C</dd></div></dl><a class="btn ghost small" data-ready="${name}" href="${REPO}/blob/main/samples/ready/${name}.gcode" download="heatbrush-${name}.gcode">Download</a></li>`; }).join("")}</ul>`; };
const page = (file: string) => PAGES.find((p) => p.file === file)!;
const next = (file: string) => `<nav class="next" aria-label="Next page" style="--paint:var(${page(file).paint.replace("--fire", "--pink")});--on:var(${page(file).on})"><a href="./${file}"><canvas data-art="${NEXT[file][0]}" data-rows="44" aria-hidden="true"></canvas><span class="display">${NEXT[file][1]}</span></a></nav>`;

export const blocks = (html: string): string => html
  .replace("<!--pictures-->", pictures).replace("<!--refused-->", refused).replace("<!--rules-->", rules).replace("<!--shades-->", shades).replace("<!--ready-->", ready)
  .replace(/(\d) (°C|mm\b)/g, "$1\u00a0$2")
  .replace(/<!--next:([\w.]+)-->/g, (_, f: string) => { if (!PAGES.some((p) => p.file === f)) throw new Error(`No page ${f}`); return next(f); });
