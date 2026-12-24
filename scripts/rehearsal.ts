import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { AIR_GAP, checkRehearsal, rehearse } from "../src/core/air";
import { readPicture } from "../src/cli/files";
import { shine, VERSION } from "../src/core/job";

/** Makes the rehearsal file and runs it through the printer's firmware. usage: npm run rehearsal     needs Docker */
const sliced = readFileSync("tests/fixtures/pla-test-plate.gcode", "utf8"), at = "samples/rehearsal/rehearsal.gcode";
const job = shine(readPicture("samples/shapes/heart.png"), sliced, { size: 28 }, { speed: 40, pitch: 0.4 }), text = rehearse(job.print, job.plan, VERSION), wrong = checkRehearsal(text, sliced);
if (wrong.length) throw new Error(wrong.join(" "));
mkdirSync("samples/rehearsal", { recursive: true }); writeFileSync(at, text);
const run = (version: string) => { const out = execFileSync("scripts/firmware.sh", [at, version], { encoding: "utf8", maxBuffer: 1e9 }); return JSON.parse(out.slice(out.indexOf("{"))) as Record<string, unknown>; };
const firmware = Object.fromEntries(["2.2.0", "2.1.0"].map((v) => [v, run(v)]));
writeFileSync("docs/evidence/rehearsal.json", `${JSON.stringify({ command: "npm run rehearsal", file: at, gapMm: AIR_GAP, drawingSeconds: Math.round(job.plan.brushSeconds), wholeFileMinutes: Math.round(Number(firmware["2.2.0"].simulatedSeconds) / 60), firmware }, null, 1)}\n`);
console.log(JSON.stringify(firmware, null, 1));
