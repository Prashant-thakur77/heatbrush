import { BLOCK_END, BLOCK_START, BRUSH_HEAD, OBJECT_NAME, U1 } from "./u1";
import { readSliced, words } from "./gcode";
import { distanceTo } from "./grid";

export interface Finding { id: string; rule: string; ok: boolean; detail: string; line?: number }
export interface SafetyReport { safe: boolean; findings: Finding[]; brushSeconds: number; contactMm: number }

/**
 * The exact lines a brush step may hold. Anything else is refused, even when it looks harmless:
 * firmware reads "E+5", "G1.0" or full-width digits differently from most readers, so close is not good enough.
 */
const N = String.raw`\d{1,6}(?:\.\d{1,4})?`;
const LINE = new RegExp(`^(?:|;[ -~]*|G90|M82|M83|M106 S0|G4 P20000|T3 A0|T[0-2]|M10[49] S\\d{1,3} T(?:3 A0|[0-2])|M73 P\\d{1,3} R\\d{1,5}|SET_VELOCITY_LIMIT ACCEL=${N}|M220 S100|EXCLUDE_OBJECT_(?:START|END) NAME=\\S{1,200}|MOVE_TO_DISCARD_FILAMENT_POSITION|MOVE_TO_XY_IDLE_POSITION_EXTRUDER|ROUGHLY_CLEAN_NOZZLE|G1(?= )(?: X-?${N})?(?: Y-?${N})?(?: Z${N})?(?: F${N})?)$`);
/** The same with filament in it, only to give a clearer reason */
const PUSHES = /^G\d[^;]*E/i;

export const SLOWEST_ALLOWED = 1;
/** Slowest move that is not a brush stroke, mm/s */
export const SLOWEST_TRAVEL = 10;
/** With less acceleration than this, short strokes never reach their speed. mm/s2 */
export const LEAST_ACCEL = 500, MOST_ACCEL = 5000;
/** Deepest and highest the brush may run compared with the top face, mm */
export const DEEPEST = 0.1, HIGHEST = 0.15;
/** Longest total time the middle of the nozzle may spend inside any circle as wide as the hot tip, s. Good plans stay under 5. */
export const LONGEST_STAY = 8, TIP = 1.3;
/** Closest the middle of the nozzle may come to the edge of the top face, mm */
export const EDGE = 0.4;
/** Time on the wood is counted in squares of this size, mm */
const SPOT = 0.25;
const AROUND = Array.from({ length: 49 }, (_, n) => [(n % 7) - 3, Math.floor(n / 7) - 3]).filter(([i, j]) => Math.hypot(i, j) * SPOT <= TIP / 2);

export const RULES: Record<string, string> = {
  original: "Your sliced file is unchanged",
  one: "One brush step, right before the end",
  empty: "The brush head never pushes filament",
  temp: "No head goes above 300 °C",
  hot: "The brush is hot before it touches",
  surface: "The brush stays on the printed top face",
  height: "The brush never goes more than 0.1 mm into the top face",
  clear: "Travel moves clear the print",
  still: "The brush never stops or lingers on the wood",
  slow: "The brush never goes slower than 1 mm/s",
  reach: "Every move is inside the U1's reach",
  back: "The print head is back and hot for the end, clear of the picture",
  cool: "Every other head is off while the brush works",
  off: "The brush head is switched off afterwards",
  known: "The brush step holds only commands from a short safe list",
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
  /** When the file cannot be read to the end, only the rules that failed are listed.
   * "Unchanged" needs the sliced file to compare with. */
  const done = (seconds?: number, mm = 0): SafetyReport => {
    const findings = Object.entries(RULES).filter(([id]) => bad.has(id) || (seconds !== undefined && (id !== "original" || original !== undefined))).map(([id, rule]) => ({ id, rule, ok: !bad.has(id), detail: bad.get(id)?.detail ?? "", line: bad.get(id)?.line }));
    return { safe: bad.size === 0, findings, brushSeconds: seconds ?? 0, contactMm: mm };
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
    return i >= 0 && j >= 0 && i < mask.w && j < mask.h && depth[j * mask.w + i] > EDGE;
  };

  const s = print.state;
  let { x, y, z: h, feed } = s;
  let head = printHead, absolute = false, relativeE = s.relativeE, accel = s.accel, swaps = 0;
  /** At the wipe station, where a macro has moved the head: x and y are not known until the next full move. */
  let atWipe = false;
  const heat = [0, 0, 0, 0], waited = [0, 0, 0, 0];
  print.heats.forEach((t, n) => { heat[n] = waited[n] = t; });
  heat[printHead] = waited[printHead] = print.nozzleTemp;
  let fullSpeed = false, object = "";
  let seconds = 0, mm = 0;
  const stay = new Map<number, number>();
  const linger = (px: number, py: number, t: number, line: number) => {
    const u = Math.floor(px / SPOT), v = Math.floor(py / SPOT), at = (i: number, j: number) => (u + i) * 10000 + v + j;
    stay.set(at(0, 0), (stay.get(at(0, 0)) ?? 0) + t);
    let near = 0; for (const [i, j] of AROUND) near += stay.get(at(i, j)) ?? 0;
    if (near > LONGEST_STAY) fail("still", `The brush spends more than ${LONGEST_STAY} seconds near X${Math.floor(px)} Y${Math.floor(py)}.`, line);
  };
  /** Speed and direction of the last stroke, mm/s. Turning round takes time too. */
  let going = [0, 0];

  // The rest of the file is the slicer's, but a file from somewhere else may not be. Without the sliced file these two are what can still be read.
  lines.forEach((l, i) => { const m = i > a && i < z ? null : /^\s*M10[49]\b[^;]*?\bS\s*(\d+(?:\.\d+)?)/i.exec(l); if (m && Number(m[1]) > U1.maxHeadTemp) fail("temp", `A head is set to ${m[1]} °C outside the brush step.`, i); });
  for (let i = z + 1; i < lines.length && !/^PRINT_END\b/.test(lines[i]); i++) if (/^\s*G\d/i.test(lines[i]) && !/^\s*G9[0-2]\b/i.test(lines[i])) fail("back", "The head moves between the brush step and the end of the print.", i);

  for (let i = a + 1; i < z; i++) {
    const code = lines[i];
    if (!LINE.test(code)) {
      if (PUSHES.test(code)) fail("empty", "A brush move pushes or pulls filament.", i);
      fail("known", `“${code.slice(0, 60)}” is not a line the brush step may use.`, i);
      continue;
    }
    if (!code || code[0] === ";" || code.startsWith("M73")) continue;
    const w = words(code);
    const low = topZ + 0.5, high = topZ + 2;

    if (code.startsWith("G1")) {
      if (!absolute) fail("reach", "A move is made before the machine is told to use bed positions (G90).", i);
      const nx = w.X ?? x, ny = w.Y ?? y, nh = w.Z ?? h;
      if (w.F !== undefined) feed = w.F;
      const speed = feed / 60, flat = Math.hypot(nx - x, ny - y), moves = "X" in w || "Y" in w || "Z" in w;
      if (!moves) continue;
      if (atWipe && !("X" in w && "Y" in w && !("Z" in w) && h >= high)) fail("clear", "The head must leave the wipe station with one level move, well above the print.", i);
      const [lx, ly] = [U1.travel.x, U1.travel.y];
      if (nx < lx[0] || nx > lx[1] || ny < ly[0] || ny > ly[1] || nh > U1.maxZ) fail("reach", `X${nx} Y${ny} Z${nh} is outside the machine's reach.`, i);
      if (nh < topZ - (head === BRUSH_HEAD ? DEEPEST : 0) - 0.001 || (head !== BRUSH_HEAD && nh < s.z - 0.001)) fail("height", `A move goes to ${nh} mm. The top face is at ${topZ} mm.`, i);
      const onWood = head === BRUSH_HEAD && h < topZ + HIGHEST && nh < topZ + HIGHEST;
      if (!onWood && speed < SLOWEST_TRAVEL - 1e-6) fail("slow", `A travel move runs at ${speed.toFixed(2)} mm/s.`, i);
      if (head !== BRUSH_HEAD) {
        if (flat > 0.01 && Math.min(h, nh) < low) fail("clear", "The print head crosses the finished face too low.", i);
      } else if (Math.min(h, nh) < low) {
        if (heat[BRUSH_HEAD] < 200 || waited[BRUSH_HEAD] !== heat[BRUSH_HEAD]) fail("hot", "The brush comes down before it has been told to reach its temperature.", i);
        if (heat.some((t, n) => n !== BRUSH_HEAD && t > 0)) fail("cool", `Head ${heat.findIndex((t, n) => n !== BRUSH_HEAD && t > 0) + 1} is still heated while the brush is down.`, i);
        if (!fullSpeed) fail("slow", "The brush step does not set the print speed back to 100%. A slower setting on the screen would burn deeper.", i);
        if (accel < LEAST_ACCEL) fail("slow", `Acceleration is set to ${accel}, so the brush would crawl.`, i);
        if (accel > MOST_ACCEL) fail("known", `Acceleration is set to ${accel}. The brush needs ${MOST_ACCEL} or less.`, i);
        if (onWood) {
          if (flat === 0) fail("still", "The brush is told to stay where it is while touching the wood.", i);
          if (speed < SLOWEST_ALLOWED - 1e-6) fail("slow", `A brush move runs at ${speed.toFixed(2)} mm/s.`, i);
          const to = flat ? [((nx - x) / flat) * speed, ((ny - y) / flat) * speed] : [0, 0];
          linger(x, y, Math.hypot(to[0] - going[0], to[1] - going[1]) / 2 / Math.max(accel, 1), i);
          going = to;
          const n = Math.max(1, Math.ceil(flat / 0.2));
          for (let k = 0; k <= n; k++) {
            const px = x + ((nx - x) * k) / n, py = y + ((ny - y) * k) / n;
            if (!onTop(px, py)) { fail("surface", `The brush leaves the top face near X${nx} Y${ny}.`, i); break; }
            if (k === n) continue;
            linger(px, py, flat / n / speed, i);
          }
          seconds += flat / speed; mm += flat;
        } else {
          const down = nh < h;
          going = [0, 0];
          if (h < low && nh < low) fail("clear", "The brush travels too close to the surface.", i);
          else if (flat < 0.3) fail("still", "The brush comes straight down or up on one spot.", i);
          else if (flat > 3) fail("clear", "A long travel move runs too close to the surface.", i);
          else if (!onTop(down ? nx : x, down ? ny : y)) fail("surface", `The brush comes down or lifts off beside the top face, near X${nx} Y${ny}.`, i);
          if (Math.min(h, nh) > topZ + HIGHEST) fail("clear", "The brush hovers just above the wood.", i);
        }
      }
      x = nx; y = ny; h = nh; atWipe = false;
      continue;
    }

    // Setting the speed back to 100% does not stop the head, so it may happen in the middle of a stroke.
    if (head === BRUSH_HEAD && !atWipe && h < low && code !== "M220 S100") fail("still", `“${code}” runs while the brush is touching the wood.`, i);
    if (/^M10[49]/.test(code)) {
      const wait = code.startsWith("M109");
      if (w.S > U1.maxHeadTemp) fail("temp", `Head ${w.T + 1} is set to ${w.S} °C.`, i);
      if (w.T !== BRUSH_HEAD && w.T !== printHead && w.S !== 0) fail("known", `Head ${w.T + 1} has no part in the brush step.`, i);
      if (w.T === printHead && w.S !== 0 && w.S !== print.nozzleTemp) fail("back", `The print head is set to ${w.S} °C. The sliced file uses ${print.nozzleTemp} °C.`, i);
      if (wait && !atWipe) fail("still", "A head heats up over the print instead of at the wipe station.", i);
      heat[w.T] = w.S;
      if (wait) waited[w.T] = w.S;
    } else if (/^T\d/.test(code)) {
      swaps++;
      if (h < high) fail("clear", "Heads are swapped too close to the print.", i);
      if (w.T !== (swaps === 1 ? BRUSH_HEAD : printHead) || swaps > 2) fail("known", "The brush step may pick up head 4 once and go back once.", i);
      head = w.T; atWipe = true;
    } else if (/^(MOVE_TO|ROUGHLY)/.test(code)) {
      if (h < high) fail("clear", "The head goes to the wipe station too low.", i);
      atWipe = true;
      // The wipe macro leaves the machine in relative mode.
      if (code.startsWith("ROUGHLY")) absolute = false;
    } else if (code.startsWith("G4")) { if (!atWipe) fail("still", "The head waits over the print instead of at the wipe station.", i); }
    else if (code === "G90") absolute = true;
    else if (code === "M82" || code === "M83") relativeE = code === "M83";
    else if (code === "M220 S100") fullSpeed = true;
    else if (code.startsWith("EXCLUDE_OBJECT")) {
      const name = code.slice(code.indexOf("=") + 1), start = code.startsWith("EXCLUDE_OBJECT_START");
      if (!OBJECT_NAME.test(name) || !print.objects.some((o) => o.name === name) || (start ? object !== "" : object !== name)) fail("known", `“${name.slice(0, 40)}” is not an object of this print, or its start and end do not match.`, i);
      object = start ? name : "";
    } else if (code.startsWith("SET_VELOCITY")) accel = Number(code.split("=")[1]);
  }
  if (heat[BRUSH_HEAD] > 0) fail("off", "The brush head is still heating after the brush step.");
  if (head !== printHead) fail("back", `Head ${head + 1} is active at the end instead of head ${printHead + 1}.`);
  else if (waited[printHead] !== print.nozzleTemp || heat[printHead] !== print.nozzleTemp) fail("back", "The print head is not hot again. The end of the print would stop with an error.");
  else if (object) fail("back", "The brush step ends inside an object the printer could skip.");
  else if (!atWipe || !absolute || h < topZ + 2) fail("back", "The print head does not wait beside the bed, above the print.");
  else if (Math.abs(accel - s.accel) > 0.01) fail("back", "The acceleration is not set back.");
  else if (relativeE !== s.relativeE) fail("back", "The filament mode is not set back.");
  else if (s.feed && Math.abs(feed - s.feed) > 0.01) fail("back", "The speed is not set back.");
  return done(seconds, mm);
}
