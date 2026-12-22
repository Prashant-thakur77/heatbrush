import { BLOCK_END, BLOCK_START, BRUSH_HEAD, U1 } from "./u1";
import { readSliced, words } from "./gcode";
import { distanceTo } from "./grid";

export interface Finding { id: string; rule: string; ok: boolean; detail: string; line?: number }
export interface SafetyReport { safe: boolean; findings: Finding[]; brushSeconds: number; contactMm: number }

const ALLOWED = /^(G1|G90|M82|M83|M104|M106|M109|M73|T\d|SET_VELOCITY_LIMIT|MOVE_TO_DISCARD_FILAMENT_POSITION|MOVE_TO_XY_IDLE_POSITION_EXTRUDER|ROUGHLY_CLEAN_NOZZLE)\b/;
export const SLOWEST_ALLOWED = 1;

const RULES: Record<string, string> = {
  original: "Your sliced file is unchanged",
  one: "One brush step, right before the end",
  empty: "The brush head never pushes filament",
  temp: "No head goes above 300 °C",
  hot: "The brush is hot before it touches",
  surface: "The brush stays on the printed top face",
  height: "The brush never goes below the top face",
  clear: "Travel moves clear the print",
  still: "The brush never stops on the wood",
  slow: "The brush never goes slower than 1 mm/s",
  reach: "Every move is inside the U1's reach",
  back: "The print head is back, hot and in place for the end",
  off: "The brush head is switched off afterwards",
  known: "Only stock U1 commands are used",
};

/**
 * Reads a finished file from scratch and looks for anything unsafe.
 * It does not use the writer: it works from the text alone, plus the sliced file it came from when there is one.
 */
export function checkFile(text: string, original?: string): SafetyReport {
  const lines = text.split(/\r?\n/);
  const bad = new Map<string, { detail: string; line?: number }>();
  const fail = (id: string, detail: string, line?: number) => { if (!bad.has(id)) bad.set(id, { detail, line: line === undefined ? undefined : line + 1 }); };
  const starts = lines.flatMap((l, i) => (l === BLOCK_START ? [i] : []));
  const ends = lines.flatMap((l, i) => (l === BLOCK_END ? [i] : []));
  const done = (seconds = 0, mm = 0): SafetyReport => {
    const findings = Object.entries(RULES).map(([id, rule]) => ({ id, rule, ok: !bad.has(id), detail: bad.get(id)?.detail ?? "", line: bad.get(id)?.line }));
    return { safe: bad.size === 0, findings, brushSeconds: seconds, contactMm: mm };
  };
  if (starts.length !== 1 || ends.length !== 1 || ends[0] < starts[0]) {
    fail("one", starts.length ? "The file has a broken or repeated brush step." : "The file has no brush step.");
    return done();
  }
  const [a, z] = [starts[0], ends[0]];
  const rest = [...lines.slice(0, a), ...lines.slice(z + 1)];
  if (original !== undefined && rest.join("\n") !== original.split(/\r?\n/).join("\n")) fail("original", "Lines of the sliced file were changed, removed or moved.");

  let print;
  try { print = readSliced(rest.join("\n")); } catch (e) { fail("original", (e as Error).message); return done(); }
  if (print.insertAt !== a) fail("one", "The brush step is not right before the end of the print.", a);

  const { mask, topZ, tool: printHead } = print;
  const depth = distanceTo(mask, (v) => v === 0);
  const onTop = (x: number, y: number) => {
    const i = Math.round((x - mask.x0) / mask.cell), j = Math.round((y - mask.y0) / mask.cell);
    return i >= 0 && j >= 0 && i < mask.w && j < mask.h && depth[j * mask.w + i] > 0.4;
  };

  let { x, y, z: h, feed } = print.state;
  let head = printHead, atWipe = false;
  const heat = [0, 0, 0, 0];
  const waited = [0, 0, 0, 0];
  heat[printHead] = waited[printHead] = print.nozzleTemp;
  let seconds = 0, mm = 0, accelSet = 0;
  for (let i = a + 1; i < z; i++) {
    const code = lines[i].split(";", 1)[0].trim();
    if (!code) continue;
    if (!ALLOWED.test(code)) { fail("known", `“${code}” is not on the list of commands the brush step may use.`, i); continue; }
    const w = words(code);
    const touching = head === BRUSH_HEAD && !atWipe && h < topZ + 0.5;
    if (/^G1\b/.test(code)) {
      if ("E" in w) fail("empty", "A brush move pushes or pulls filament.", i);
      const nx = w.X ?? x, ny = w.Y ?? y, nh = w.Z ?? h;
      if (w.F !== undefined) feed = w.F;
      if (!(feed > 0)) fail("slow", "A move has no speed.", i);
      const [lx, ly] = [U1.travel.x, U1.travel.y];
      if (nx < lx[0] || nx > lx[1] || ny < ly[0] || ny > ly[1] || nh > U1.maxZ || nh < 0) fail("reach", `X${nx} Y${ny} Z${nh} is outside the machine's reach.`, i);
      if (nh < topZ - 0.001 || (head !== BRUSH_HEAD && nh < print.state.z - 0.001)) fail("height", `A move goes to ${nh} mm. The top face is at ${topZ} mm.`, i);
      const flat = Math.hypot(nx - x, ny - y);
      const inContact = h < topZ + 0.05 && nh < topZ + 0.05;
      if (head === BRUSH_HEAD) {
        if (inContact) {
          const speed = feed / 60;
          if (flat === 0) fail("still", "The brush is told to stay where it is while touching the wood.", i);
          if (speed < SLOWEST_ALLOWED - 1e-6) fail("slow", `A brush move runs at ${speed.toFixed(2)} mm/s.`, i);
          if (heat[BRUSH_HEAD] < 200 || waited[BRUSH_HEAD] !== heat[BRUSH_HEAD]) fail("hot", "The brush touches the wood before it has been told to reach its temperature.", i);
          const n = Math.max(1, Math.ceil(flat / 0.2));
          for (let k = 0; k <= n; k++) if (!onTop(x + ((nx - x) * k) / n, y + ((ny - y) * k) / n)) { fail("surface", `The brush leaves the top face near X${nx} Y${ny}.`, i); break; }
          seconds += flat / speed; mm += flat;
        } else if (h < topZ + 0.5 && nh < topZ + 0.5) fail("clear", "The brush travels too close to the surface.", i);
        else if ((h < topZ + 0.5 || nh < topZ + 0.5) && flat < 0.3) fail("still", "The brush comes straight down or up on one spot.", i);
        else if (flat > 3 && Math.min(h, nh) < topZ + 0.5) fail("clear", "A long travel move runs too close to the surface.", i);
      }
      if (head !== BRUSH_HEAD && flat > 0.01 && Math.min(h, nh) < topZ + 0.5) fail("clear", "The print head crosses the finished face too low.", i);
      if (atWipe && h < topZ + 2) fail("clear", "The head leaves the wipe station too low.", i);
      x = nx; y = ny; h = nh; atWipe = false;
      continue;
    }
    if (touching && !/^M73\b/.test(code)) fail("still", `“${code}” runs while the brush is touching the wood.`, i);
    if (/^M10[49]\b/.test(code)) {
      const t = w.T ?? head;
      if (w.S > U1.maxHeadTemp) fail("temp", `Head ${t + 1} is set to ${w.S} °C.`, i);
      if (!(t >= 0 && t < U1.heads)) { fail("known", `There is no head ${t + 1}.`, i); continue; }
      heat[t] = w.S;
      if (code.startsWith("M109")) waited[t] = w.S;
      if (code.startsWith("M109") && !atWipe) fail("still", "A head heats up over the print instead of at the wipe station.", i);
    } else if (/^T\d/.test(code)) {
      if (h < topZ + 2) fail("clear", "Heads are swapped too close to the print.", i);
      head = w.T;
      if (head === BRUSH_HEAD && !/\bA0\b/.test(code)) fail("known", "The brush head must be picked with A0, or the screen could map it to another head.", i);
    } else if (/^(MOVE_TO|ROUGHLY)/.test(code)) {
      if (h < topZ + 2) fail("clear", "The head goes to the wipe station too low.", i);
      atWipe = true;
    } else if (/^SET_VELOCITY_LIMIT/.test(code)) accelSet = Number(/ACCEL=(\d+(?:\.\d+)?)/.exec(code)?.[1] ?? 0);
  }
  if (heat[BRUSH_HEAD] > 0) fail("off", "The brush head is still heating after the brush step.");
  const s = print.state;
  if (head !== printHead) fail("back", `Head ${head + 1} is active at the end instead of head ${printHead + 1}.`);
  else if (waited[printHead] < U1.minExtrudeTemp + 10 || heat[printHead] !== waited[printHead]) fail("back", "The print head is not hot again. The end of the print would stop with an error.");
  else if (Math.abs(x - s.x) > 0.01 || Math.abs(y - s.y) > 0.01 || Math.abs(h - s.z) > 0.01) fail("back", "The print head does not return to where the sliced file left it.");
  else if (accelSet && Math.abs(accelSet - s.accel) > 0.01) fail("back", "The acceleration is not set back.");
  if (!mm) fail("one", "The brush step never touches the wood.");
  return done(seconds, mm);
}
