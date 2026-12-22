/** Files that must be refused: a good file with one thing broken in each. */
export interface Broken { name: string; rule: string; text: string }

export function broken(good: string): Broken[] {
  const lines = good.split("\n");
  const at = lines.findIndex((l, i) => i > lines.indexOf("; brushing") && l.startsWith("G1"));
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
    { name: "a stroke digs 0.3 mm in", rule: "height", text: edit((l) => { l[stroke] = l[stroke].replace(" F", " Z2.75 F"); }) },
    { name: "the brush skims the surface on its way in", rule: "clear", text: edit((l) => l.splice(at, 0, "G1 X150 Y140 Z3.4 F6000")) },
    { name: "the print head crosses the picture too low", rule: "clear", text: edit((l) => l.splice(lastBack + 2, 0, "G1 X150 Y140 Z3.4 F6000")) },
    { name: "the brush waits on the wood", rule: "still", text: edit((l) => l.splice(stroke, 0, "M109 S300 T3 A0")) },
    { name: "a stroke runs at 0.3 mm/s", rule: "slow", text: edit((l) => { l[stroke] = l[stroke].replace(/F\S+/, "F18"); }) },
    { name: "a move goes past the bed", rule: "reach", text: edit((l) => l.splice(at, 0, "G1 X290 Y140 F12000")) },
    { name: "the print head comes back cold", rule: "back", text: edit((l) => { for (let i = end; i < lastBack; i++) if (/^M10[49] S\d+ T0$/.test(l[i])) l[i] = "; cold"; }) },
    { name: "the brush head is left on", rule: "off", text: edit((l) => { const i = l.lastIndexOf("M104 S0 T3 A0"); l[i] = "; left on"; }) },
    { name: "filament hidden behind a plus sign", rule: "empty", text: edit((l) => { l[stroke] += " E+5"; }) },
    { name: "a depth hidden behind a plus sign", rule: "known", text: edit((l) => { l[stroke] += " Z+2.5"; }) },
    { name: "filament in full-width digits", rule: "empty", text: edit((l) => { l[stroke] += " E\uff15"; }) },
    { name: "a lift the firmware would ignore", rule: "known", text: edit((l) => { l[end + 1] = l[end + 1].replace("G1", "G1.0"); }) },
    { name: "a head change that names two heads", rule: "known", text: swap("T3 A0", "T0 A0 T3") },
    { name: "a brush heater line that could reach another head", rule: "known", text: swap("M104 S0 T3 A0", "M104 S0 T3") },
    { name: "a wait with no temperature", rule: "known", text: edit((l) => { const i = l.findLastIndex((x) => /^M109 S\d+ T0$/.test(x)); l[i] = "M109 T0"; }) },
    { name: "a macro with extra offsets", rule: "known", text: swap("MOVE_TO_XY_IDLE_POSITION_EXTRUDER", "MOVE_TO_XY_IDLE_POSITION_EXTRUDER Z_OFFSET=-6") },
    { name: "a top speed limit of 0.05 mm/s", rule: "known", text: edit((l) => l.splice(at, 0, "SET_VELOCITY_LIMIT VELOCITY=0.05")) },
    { name: "almost no acceleration", rule: "slow", text: edit((l) => l.splice(at - 1, 0, "SET_VELOCITY_LIMIT ACCEL=1")) },
    { name: "the brush rubs one spot over and over", rule: "still", text: edit((l) => { const [x, y] = /X(\S+) Y(\S+)/.exec(l[stroke])!.slice(1).map(Number); l.splice(stroke + 1, 0, ...Array.from({ length: 1000 }, (_, k) => `G1 X${(x + (k % 2 ? 0 : 0.1)).toFixed(3)} Y${y} F60`)); }) },
    { name: "a landing at a crawl", rule: "slow", text: edit((l) => { l[at + 1] = l[at + 1].replace(/F\S+/, "F1"); }) },
    { name: "the brush hovers over the wood", rule: "clear", text: edit((l) => { const [x, y] = /X(\S+) Y(\S+)/.exec(l[at])!.slice(1).map(Number); l.splice(at + 1, 0, `G1 X${x + 1} Y${y} Z3.52 F1200`, `G1 X${x} Y${y} Z3.85 F1200`); }) },
    { name: "the brush lands beside the plate", rule: "surface", text: edit((l) => l.splice(at + 1, 0, "G1 X60 Y60 F12000", "G1 X61 Y60 Z3.05 F1200", "G1 X62 Y60 Z3.85 F1200", l[at])) },
    { name: "the head leaves the wiper on a slope", rule: "clear", text: edit((l) => l.splice(at, 1)) },
    { name: "the wipe macro's relative mode is left on", rule: "reach", text: edit((l) => { const i = l.lastIndexOf("G90", at); l[i] = "; relative"; }) },
    { name: "the print head stays hot during brushing", rule: "cool", text: swap("M104 S0 T0", "; still hot") },
    { name: "the print head comes back too hot", rule: "back", text: edit((l) => { const i = l.findLastIndex((x) => /^M109 S\d+ T0$/.test(x)); l[i] = "M109 S300 T0"; }) },
    { name: "a third head is heated", rule: "known", text: edit((l) => l.splice(at - 1, 0, "M104 S300 T1")) },
    { name: "a slower print speed is left as it is", rule: "slow", text: lines.filter((l) => l !== "M220 S100").join("\n") },
    { name: "the print speed is set to half", rule: "known", text: edit((l) => l.splice(at, 0, "M220 S50")) },
    { name: "the brush circles round one corner", rule: "still", text: edit((l) => { const [x, y] = /X(\S+) Y(\S+)/.exec(l[stroke])!.slice(1).map(Number), a = Math.floor(x) - 0.1, b = Math.floor(y) - 0.1; l.splice(stroke + 1, 0, ...Array.from({ length: 80 }, (_, k) => `G1 X${(a + (k % 4 === 1 || k % 4 === 2 ? 0.2 : 0)).toFixed(3)} Y${(b + (k % 4 > 1 ? 0.2 : 0)).toFixed(3)} F60`)); }) },
    { name: "the brush shakes back and forth", rule: "still", text: edit((l) => { const [x, y] = /X(\S+) Y(\S+)/.exec(l[stroke])!.slice(1).map(Number); l.splice(stroke + 1, 0, ...Array.from({ length: 3000 }, (_, k) => `G1 X${(x + (k % 2 ? 0 : 0.1)).toFixed(3)} Y${y} F2400`)); }) },
    { name: "a hot head moves down after the brush step", rule: "back", text: edit((l) => l.splice(l.indexOf("; HEATBRUSH BLOCK END") + 1, 0, "G1 X135 Y135 Z1 F6000")) },
    { name: "a head is set to 350 °C before the print", rule: "temp", text: edit((l) => l.splice(l.indexOf(";LAYER_CHANGE"), 0, "M104 S350 T3 A0")) },
    { name: "an object that is not in the print", rule: "known", text: edit((l) => { const i = l.findIndex((x, n) => n > at - 3 && x.startsWith("EXCLUDE_OBJECT_START")); l[i] += "_other"; }) },
    { name: "the loaded head comes back down to the picture", rule: "back", text: edit((l) => l.splice(lastBack + 2, 0, "G1 X150 Y140 F12000", "G1 Z3.05 F600")) },
    { name: "an unknown command slips in", rule: "known", text: edit((l) => l.splice(at, 0, "SAVE_CONFIG")) },
  ];
}
