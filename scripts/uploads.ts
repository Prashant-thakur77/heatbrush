/**
 * npm run uploads   sends files with the command line tool to Snapmaker's own file service, in Docker,
 * reads each one back, and saves the result in docs/evidence/uploads.json. No printer takes part.
 */
import { fileURLToPath } from "node:url";
import { execFile } from "node:child_process";
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { promisify } from "node:util";
import { broken } from "../src/core/broken";

const root = fileURLToPath(new URL("..", import.meta.url)), run = promisify(execFile), IMAGE = "heatbrush-service:2.2.0", NAME = "heatbrush-uploads";
const docker = async (...a: string[]) => (await run("docker", a)).stdout.trim();
const cli = async (...a: string[]) => { try { await run(process.execPath, [`${root}dist/cli/heatbrush.js`, ...a]); return { ok: true, said: "" }; } catch (e) { return { ok: false, said: (e as { stderr: string }).stderr.trim() }; } };

await run("npm", ["run", "build:cli"], { cwd: root });
if (!(await docker("image", "ls", "-q", IMAGE))) { console.error("Building the service image (about 2 minutes, once)..."); await docker("build", "-q", "-t", IMAGE, `${root}upload-check`); }
await docker("run", "-d", "--rm", "--name", NAME, "--memory", "600m", "-p", "127.0.0.1::7125", IMAGE);
try {
  const at = (await docker("port", NAME, "7125")).split("\n")[0], url = `http://${at}`;
  let info: { result: { moonraker_version: string } } | undefined;
  for (let i = 0; i < 60 && !info; i++) { info = await fetch(`${url}/server/info`).then((r) => r.json() as Promise<typeof info>).catch(() => undefined); if (!info) await new Promise((r) => setTimeout(r, 500)); }
  if (!info) throw new Error("The service did not start.");

  const ready = readdirSync(`${root}samples/ready`).filter((f) => f.endsWith(".gcode")).sort();
  const files = [];
  for (const f of ready) {
    const sent = await cli("send", `${root}samples/ready/${f}`, "--printer", at);
    const back = Buffer.from(await (await fetch(`${url}/server/files/gcodes/${f}`)).arrayBuffer());
    const meta = ((await (await fetch(`${url}/server/files/metadata?filename=${f}`)).json()) as { result?: { size?: number; layer_count?: number; estimated_time?: number } }).result;
    files.push({ file: f, sent: sent.ok, sameBytes: back.equals(readFileSync(`${root}samples/ready/${f}`)), readByTheService: !!meta?.size && !!meta.estimated_time });
  }
  const again = await cli("send", `${root}samples/ready/${ready[0]}`, "--printer", at), over = await cli("send", `${root}samples/ready/${ready[0]}`, "--printer", at, "--replace");

  // Broken files must never leave this computer.
  mkdirSync(`${root}out/broken`, { recursive: true });
  const list = async () => ((await (await fetch(`${url}/server/files/list?root=gcodes`)).json()) as { result: { path: string }[] }).result.length;
  const bad = broken(readFileSync(`${root}samples/ready/shine-snowflake.gcode`, "utf8")), before = await list();
  let refused = 0;
  for (const [i, b] of bad.entries()) { writeFileSync(`${root}out/broken/${i}.gcode`, b.text); if (!(await cli("send", `${root}out/broken/${i}.gcode`, `${root}tests/fixtures/pla-plaque-70.gcode`, "--printer", at)).ok) refused++; }
  const reached = (await list()) - before;
  const prints = ((await (await fetch(`${url}/server/history/totals`)).json()) as { result: { job_totals: { total_jobs: number } } }).result.job_totals.total_jobs;

  const evidence = {
    what: "Files sent with “heatbrush send” to Snapmaker's u1-moonraker source, the service that stores print files on a U1, running in Docker with its own settings. The parts that need the printer, its cloud or its screen are left out. No real printer took part.",
    firmware: "2.2.0", source: /SERVICE_COMMIT=(\w{7})/.exec(readFileSync(`${root}upload-check/Dockerfile`, "utf8"))![1],
    arrivedUnchanged: `${files.filter((f) => f.sent && f.sameBytes).length} of ${files.length}`, readByTheService: `${files.filter((f) => f.readByTheService).length} of ${files.length}`,
    brokenFilesRefused: `${refused} of ${bad.length}`, brokenFilesThatArrived: reached, printsStarted: prints,
    secondFileWithTheSameName: { refused: !again.ok, withReplace: over.ok }, files,
  };
  writeFileSync(`${root}docs/evidence/uploads.json`, JSON.stringify(evidence, null, 2) + "\n");
  console.log(JSON.stringify(evidence, null, 2));
} finally { await docker("stop", "-t", "2", NAME).catch(() => ""); }
