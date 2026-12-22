import { BLOCK_END, BLOCK_START, BRUSH_HEAD } from "./u1";
import type { SlicedPrint } from "./gcode";
import type { Plan } from "./plan";

/** Clear of the print while travelling between rows, mm */
export const HOP = 0.8;
/** Clear of the print while changing heads, mm */
export const LIFT = 5;
export const BRUSH_ACCEL = 1000;

const mm = (v: number) => String(Math.round(v * 1000) / 1000);
const feed = (mmPerS: number) => String(Math.round(mmPerS * 600) / 10);

/** Puts one brush block in front of the end sequence. Every original line stays as it was. */
export function writeBrushed(print: SlicedPrint, plan: Plan, version: string): string {
  const block = brushBlock(print, plan, version);
  return [...print.lines.slice(0, print.insertAt), ...block, ...print.lines.slice(print.insertAt)].join("\n");
}

export function brushBlock(print: SlicedPrint, plan: Plan, version: string): string[] {
  const { topZ, tool, state, nozzleTemp } = print;
  const b = plan.settings;
  const B = BRUSH_HEAD;
  const high = topZ + LIFT, hop = topZ + HOP;
  const out: string[] = [
    BLOCK_START,
    `; HeatBrush ${version}. Head ${B + 1} must be EMPTY and CLEAN. Stay with the printer and ventilate the room.`,
    `; ${b.shine ? "shine" : "brush"} ${b.temp} C, rows ${b.pitch} mm, ${b.shine ? b.slowest : `${b.slowest}-${b.fastest}`} mm/s, about ${Math.ceil(plan.brushSeconds / 60)} min of brushing`,
    `; brush height ${mm(b.trim)} mm from the top face`,
    b.shine ? "; polishes ordinary PLA: shiny shapes on a matt top" : `; shades are predicted from ${b.profile.measured ? "a measured test plate" : "published data"}`,
    "G90",
    `G1 Z${mm(high)} F600`,
    `M104 S0 T${tool}`,
    `M104 S${b.temp} T${B} A0`,
    `T${B} A0`,
    "M106 S0",
    "MOVE_TO_DISCARD_FILAMENT_POSITION",
    `M109 S${b.temp} T${B} A0`,
    "ROUGHLY_CLEAN_NOZZLE",
    "MOVE_TO_XY_IDLE_POSITION_EXTRUDER",
    "G90",
    `SET_VELOCITY_LIMIT ACCEL=${BRUSH_ACCEL}`,
    "; brushing",
  ];
  let done = 0, told = -1;
  plan.runs.forEach((run, r) => {
    const contact = topZ + (plan.heights?.[r] ?? b.trim);
    const first = run[0];
    const l = Math.hypot(first.x2 - first.x1, first.y2 - first.y1) || 1;
    // Come down on a slope so the nozzle never stands still on the wood.
    const sx = first.x1 - ((first.x2 - first.x1) / l) * HOP, sy = first.y1 - ((first.y2 - first.y1) / l) * HOP;
    out.push(`G1 X${mm(sx)} Y${mm(sy)} F12000`, `G1 X${mm(first.x1)} Y${mm(first.y1)} Z${mm(contact)} F1200`);
    let lastFeed = "";
    for (const m of run) {
      const f = feed(m.speed);
      out.push(`G1 X${mm(m.x2)} Y${mm(m.y2)}${f === lastFeed ? "" : ` F${f}`}`);
      lastFeed = f;
      done += Math.hypot(m.x2 - m.x1, m.y2 - m.y1) / m.speed;
      const percent = Math.floor((done / plan.brushSeconds) * 100);
      if (percent !== told) { told = percent; out.push(`M73 P${Math.min(99, percent)} R${Math.ceil((plan.brushSeconds - done) / 60)}`); }
    }
    const end = run[run.length - 1];
    const k = Math.hypot(end.x2 - end.x1, end.y2 - end.y1) || 1;
    out.push(`G1 X${mm(end.x2 + ((end.x2 - end.x1) / k) * HOP)} Y${mm(end.y2 + ((end.y2 - end.y1) / k) * HOP)} Z${mm(hop)} F1200`);
  });
  out.push(
    "; brushing done",
    `G1 Z${mm(high)} F600`,
    `M104 S0 T${B} A0`,
    `M104 S${nozzleTemp} T${tool}`,
    `T${tool}`,
    "MOVE_TO_DISCARD_FILAMENT_POSITION",
    `M109 S${nozzleTemp} T${tool}`,
    "ROUGHLY_CLEAN_NOZZLE",
    "MOVE_TO_XY_IDLE_POSITION_EXTRUDER",
    "G90",
    state.relativeE ? "M83" : "M82",
    `SET_VELOCITY_LIMIT ACCEL=${mm(state.accel)}`,
    `G1 X${mm(state.x)} Y${mm(state.y)} F12000`,
    `G1 Z${mm(state.z)} F600`,
    `G1 F${mm(state.feed || 6000)}`,
    BLOCK_END,
  );
  return out;
}
