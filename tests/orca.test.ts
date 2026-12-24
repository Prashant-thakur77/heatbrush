import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { checkFile } from "../src/core/safety";
import { fixture } from "./util";

const root = fileURLToPath(new URL("..", import.meta.url));
/** Windows has no /bin/sh, so only its own line is tried there. */
const windows = process.platform === "win32";
const page = readFileSync(`${root}docs/ORCA.md`, "utf8");
const lineFor = (system: string) => new RegExp(`\\*\\*${system}\\*\\*\\s+\`\`\`\\w+\\n(.+)\\n`).exec(page)![1];

let dir: string, tool: string, picture: string;
beforeAll(() => {
  dir = mkdtempSync(join(tmpdir(), "heatbrush orca "));
  tool = join(dir, "heatbrush.js"); picture = join(dir, "dog.png");
  // The single file people download, somewhere else, with nothing around it.
  execFileSync(process.execPath, [`${root}scripts/build-cli.mjs`, tool], { cwd: root });
  execFileSync(process.execPath, ["-e", `const {PNG}=require("pngjs");const p=new PNG({width:40,height:40});for(let i=0;i<1600;i++)p.data.set([i%40*6,i%40*6,i%40*6,255],i*4);require("fs").writeFileSync(process.argv[1],PNG.sync.write(p))`, picture], { cwd: root });
}, 60_000);
afterAll(() => rmSync(dir, { recursive: true, force: true }));

/** The paths in the page, changed to real ones. */
const mine = (line: string) => line.replace(/^("?)[^" ]*?(?:Program Files\\nodejs\\)?node(?:\.exe)?\1(?= )|^"[^"]+node\.exe"/, `"${process.execPath}"`).replace(/"?[^" ]*heatbrush\.js"?/, `"${tool}"`).replace(/"?[^" ]*dog\.png"?/, `"${picture}"`);
/** Orca hands over a copy of its file with .pp at the end, in a folder it chose. */
const exported = (name: string, text: string) => { const f = join(dir, `${name}.gcode.pp`); writeFileSync(f, text); return f; };
/** Linux and macOS: the line and the file in single quotes, as one text for the user's shell. */
const bySh = (line: string, file: string) => spawnSync(process.env.SHELL || "/bin/sh", ["-c", `${line} '${file.replace(/'/g, `'\\''`)}'`], { cwd: "/", encoding: "utf8", env: { HOME: dir, PATH: "/nowhere", SLIC3R_PP_HOST: "File", SLIC3R_PP_OUTPUT_NAME: "plate.gcode" } });
/** Windows: the line is cut into words at spaces outside double quotes, then the file is added. */
const byWords = (line: string, file: string) => { const [program, ...words] = [...line.matchAll(/"([^"]*)"|(\S+)/g)].map((m) => m[1] ?? m[2]); return spawnSync(program, [...words, file], { cwd: "/", encoding: "utf8", env: { PATH: "/nowhere" } }); };

describe("the lines in docs/ORCA.md, called the way Orca calls them", () => {
  const sliced = fixture("plaque-70");
  it.each(([["Linux", bySh], ["macOS", bySh], ["Windows", byWords]] as const).filter(([, call]) => call === byWords || !windows))("%s: the export comes back with a safe brush step", (system, call) => {
    const line = mine(lineFor(system)), file = exported(`${system} Anna's plate`, sliced);
    expect(line).not.toMatch(windows ? /\byou\b/ : /you|C:\\/);
    const r = call(line, file);
    expect(r.stderr).toBe("");
    expect(r.status).toBe(0);
    const after = readFileSync(file, "utf8");
    expect(after).toContain("; HEATBRUSH BLOCK START");
    expect(checkFile(after, sliced).safe).toBe(true);
  }, 30_000);

  it.skipIf(windows)("a file that is refused stops the export, says why and stays as it was", () => {
    const twice = readFileSync(`${root}samples/ready/quick-portrait.gcode`, "utf8"), file = exported("refused", twice);
    const r = bySh(mine(lineFor("Linux")), file);
    expect(r.status).not.toBe(0);
    expect(r.stderr).toContain("already has a HeatBrush block");
    expect(readFileSync(file, "utf8")).toBe(twice);
  }, 30_000);
});
