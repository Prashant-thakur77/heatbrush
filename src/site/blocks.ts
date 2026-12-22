import { readFileSync } from "node:fs";
import { RULES } from "../core/safety";
import { PAGES } from "./shell";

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
const refused = () => `<div class="tries" id="tries" hidden><div class="judge"><canvas data-art="owl" data-rows="60" aria-hidden="true"></canvas><b id="try-mark" aria-hidden="true">No.</b></div><div><div class="nums" id="nums" role="group" aria-label="Broken files"></div><p class="try-say" id="try-say" role="status"></p></div></div><details class="all"><summary>Read all 34 as a list<span aria-hidden="true"></span></summary><ol class="refused">${saved<{ brokenFiles: { file: string; reason: string }[] }>("safety").brokenFiles.map((b) => `<li><strong>${b.file[0].toUpperCase()}${b.file.slice(1)}</strong><span>${b.reason}</span></li>`).join("")}</ol></details>`;
const rules = () => `<ul class="rules">${Object.values(RULES).map((r) => `<li>${r}</li>`).join("")}</ul>`;
const shades = () => `<ul class="predicted">${Object.entries(saved<{ predictedDeltaE: Record<string, number> }>("model").predictedDeltaE).map(([v, d]) => `<li><i data-shade="${d}"></i><b>${d}</b><span>${v}</span></li>`).join("")}</ul>`;
const page = (file: string) => PAGES.find((p) => p.file === file)!;
const next = (file: string) => `<nav class="next" aria-label="Next page" style="--paint:var(${page(file).paint.replace("--fire", "--pink")});--on:var(${page(file).on})"><a href="./${file}"><canvas data-art="${NEXT[file][0]}" data-rows="44" aria-hidden="true"></canvas><span class="display">${NEXT[file][1]}</span></a></nav>`;

export const blocks = (html: string): string => html
  .replace("<!--pictures-->", pictures).replace("<!--refused-->", refused).replace("<!--rules-->", rules).replace("<!--shades-->", shades)
  .replace(/(\d) (°C|mm\b)/g, "$1\u00a0$2")
  .replace(/<!--next:([\w.]+)-->/g, (_, f: string) => { if (!PAGES.some((p) => p.file === f)) throw new Error(`No page ${f}`); return next(f); });
