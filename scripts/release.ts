import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { zipSync } from "fflate";

/** Puts the files of a release into out/release: the ready print files, the single-file command line tool and their checksums. */
const to = "out/release", ready = "samples/ready";
rmSync(to, { recursive: true, force: true }); mkdirSync(to, { recursive: true });
execFileSync(process.execPath, ["scripts/build-cli.mjs", `${to}/heatbrush.js`], { stdio: "inherit" });
const when = { mtime: new Date("2026-01-01T12:00:00") };
// The page next to the files points at pictures in the repository, so the zip gets a plain list instead.
const files = readdirSync(ready).filter((f) => f.endsWith(".gcode")), about = JSON.parse(readFileSync("docs/evidence/ready.json", "utf8")).files as Record<string, { printMinutes: number; brushMinutes: number; temp: number }>;
const note = `HeatBrush ready files\n\nNobody has printed one of these yet. Read this first:\nhttps://github.com/Prashant-thakur77/heatbrush/blob/main/docs/TESTERS.md\n\nHead 1 prints. Head 4 must be empty, clean and calibrated. Stay with the printer and air the room.\nStart with shine-test.gcode for any PLA, or test-plate.gcode for wood PLA.\n\n${files.map((f) => { const a = about[f.replace(".gcode", "")]; return `${f}: brush at ${a.temp} C, ${a.printMinutes} min of printing, ${a.brushMinutes} min of brushing`; }).join("\n")}\n`;
writeFileSync(`${to}/heatbrush-ready-files.zip`, zipSync(Object.fromEntries([["READ-ME-FIRST.txt", [Buffer.from(note), when]], ...files.map((f) => [f, [readFileSync(`${ready}/${f}`), when]])]), { level: 9 }));
const sums = ["heatbrush-ready-files.zip", "heatbrush.js"].map((f) => `${createHash("sha256").update(readFileSync(`${to}/${f}`)).digest("hex")}  ${f}`);
writeFileSync(`${to}/SHA256SUMS.txt`, `${sums.join("\n")}\n`);
console.log(sums.join("\n"));
