/** Files that must be refused: a good file with one thing broken in each. */
export interface Broken { name: string; rule: string; text: string }

export function broken(good: string): Broken[] {
  const lines = good.split("\n");
  const at = lines.indexOf("; brushing") + 1;
  const end = lines.indexOf("; brushing done");
  const stroke = lines.findIndex((l, i) => i > at + 40 && i < end && /^G1 X\S+ Y\S+ F/.test(l) && !/F12000/.test(l));
  const edit = (f: (l: string[]) => void) => { const c = [...lines]; f(c); return c.join("\n"); };
  const swap = (from: string | RegExp, to: string) => edit((l) => { const i = l.findIndex((x, n) => n > lines.indexOf("; HEATBRUSH BLOCK START") && (typeof from === "string" ? x === from : from.test(x))); l[i] = to; });
  const lastBack = lines.lastIndexOf("MOVE_TO_XY_IDLE_POSITION_EXTRUDER");
  return [
    { name: "a sliced line was changed", rule: "original", text: edit((l) => { l[lines.indexOf(";LAYER_CHANGE") + 1] = "; changed"; }) },
    { name: "the brush step is in twice", rule: "one", text: edit((l) => l.splice(end, 0, "; HEATBRUSH BLOCK START")) },
    { name: "the brush pushes filament", rule: "empty", text: edit((l) => { l[stroke] += " E0.02"; }) },
    { name: "the brush is set to 320 °C", rule: "temp", text: swap(/^M109 S\d+ T3/, "M109 S320 T3 A0") },
    { name: "the brush does not wait for heat", rule: "hot", text: swap(/^M109 S\d+ T3/, "; no wait") },
    { name: "a stroke runs off the plate", rule: "surface", text: edit((l) => { l[stroke] = l[stroke].replace(/X\S+/, "X40"); }) },
    { name: "a stroke digs 0.3 mm in", rule: "height", text: edit((l) => { l[stroke] += " Z2.75"; }) },
    { name: "the brush skims the surface on its way in", rule: "clear", text: edit((l) => l.splice(at, 0, "G1 X150 Y140 Z3.4 F6000")) },
    { name: "the print head crosses the picture too low", rule: "clear", text: edit((l) => l.splice(lastBack + 2, 0, "G1 X150 Y140 Z3.4 F6000")) },
    { name: "the brush waits on the wood", rule: "still", text: edit((l) => l.splice(stroke, 0, "M109 S300 T3 A0")) },
    { name: "a stroke runs at 0.3 mm/s", rule: "slow", text: edit((l) => { l[stroke] = l[stroke].replace(/F\S+/, "F18"); }) },
    { name: "a move goes past the bed", rule: "reach", text: edit((l) => l.splice(at, 0, "G1 X290 Y140 F12000")) },
    { name: "the print head comes back cold", rule: "back", text: edit((l) => { for (let i = end; i < lastBack; i++) if (/^M10[49] S\d+ T0$/.test(l[i])) l[i] = "; cold"; }) },
    { name: "the brush head is left on", rule: "off", text: edit((l) => { const i = l.lastIndexOf("M104 S0 T3 A0"); l[i] = "; left on"; }) },
    { name: "an unknown command slips in", rule: "known", text: edit((l) => l.splice(at, 0, "SAVE_CONFIG")) },
  ];
}
