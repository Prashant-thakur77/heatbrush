import { BLOCK_END, BLOCK_START, BRUSH_HEAD } from "./u1";
import type { SafetyReport } from "./safety";
import type { WrittenStrokes } from "./readback";

/** The usual fingerprint of a file, as sha256sum prints it. */
export async function sha256(text: string): Promise<string> {
  const sum = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)));
  return [...sum].map((b) => b.toString(16).padStart(2, "0")).join("");
}

const thousands = (n: number) => String(n).replace(/\B(?=(\d{3})+$)/g, ",");
const short = (n: number) => String(Math.round(n * 100) / 100);

/**
 * What was added to a sliced file, in plain text to paste next to a photo.
 * Everything is read back from the finished file, never from the plan, so it also describes files somebody else made.
 */
export async function printRecord(name: string, text: string, strokes: WrittenStrokes, safety: SafetyReport): Promise<string> {
  const lines = text.split("\n"), a = lines.findIndex((l) => l.startsWith(BLOCK_START)), z = lines.findIndex((l) => l.startsWith(BLOCK_END));
  const block = lines.slice(a, z + 1), note = (re: RegExp) => block.map((l) => re.exec(l)).find(Boolean);
  const shine = !!note(/^; shine /), rows = note(/rows ([\d.]+) mm/)?.[1], height = note(/^; brush height (-?[\d.]+) mm/)?.[1] ?? "0";
  const measured = !!note(/^; shades are predicted from a measured test plate/), version = note(/^; HeatBrush (\S+)\. /)?.[1] ?? "unknown";
  let slow = Infinity, fast = 0;
  for (let i = 0; i < strokes.count; i++) { const v = strokes.data[i * 5 + 4]; slow = Math.min(slow, v); fast = Math.max(fast, v); }
  const kept = safety.findings.find((f) => f.id === "original"), good = safety.findings.filter((f) => f.ok).length;
  const mins = safety.brushSeconds / 60, speeds = fast - slow < 0.05 ? `${short(slow)} mm/s` : `${short(slow)} to ${short(fast)} mm/s`;
  const row = (what: string, said: string) => `${what.padEnd(11)}${said}`;
  return [
    `HeatBrush ${version} print record`,
    row("File", name),
    row("Added", `lines ${thousands(a + 1)} to ${thousands(z + 1)} of ${thousands(lines.length)}, in one piece`),
    row("The rest", kept ? (kept.ok ? "every other line is as the slicer wrote it" : "changed since it was sliced") : "not compared with the sliced file"),
    row("Brush", `head ${BRUSH_HEAD + 1}, empty, ${strokes.temp} °C, ${short(Number(height))} mm from the top face`),
    row("Path", `${short(safety.contactMm / 1000)} m on the plate, ${mins < 1 ? "under 1" : Math.round(mins)} min, no filament`),
    row("Rows", `${rows ? `${rows} mm apart, ` : ""}${speeds}`),
    row(shine ? "Shine" : "Shades", shine ? "how strong it gets is not known before a print" : measured ? "from your own test plate" : "from published lab data, not from your own spool"),
    row("Checks", `${good} of ${safety.findings.length} passed${safety.safe ? "" : ", so do not print this file"}`),
    row("SHA-256", await sha256(text)),
  ].join("\n");
}
