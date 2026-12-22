import { RefusedFile, type SlicedPrint } from "./gcode";
import { centre } from "./job";
import { checkTrim, darkestShade, defaultBrush, type BrushSettings, type Plan, type Run } from "./plan";

/** One small plate that shows which speeds give which shade. 80 x 32 mm. */
export const TEST_PLATE = {
  width: 80, height: 32,
  speeds: [1, 1.5, 2, 3, 5, 10, 40],
  patch: 8, step: 10.5,
  /** Middle of the first patch, from the middle of the plate */
  x: -31.5, y: 6,
  /** Pairs of single strokes with these gaps between their centres, mm: the detail test */
  gaps: [1.3, 1.6, 2, 2.5, 3, 4, 5],
  gapsY: -8,
  /** Short lines at five brush heights, left to right, mm from the top face: which one is dark and leaves no groove? */
  heights: [0.1, 0.05, 0, -0.05, -0.1],
  heightsY: -13.3, heightsStep: 15, heightsLength: 10,
} as const;

export const patchCentre = (i: number) => ({ x: TEST_PLATE.x + i * TEST_PLATE.step, y: TEST_PLATE.y });

export function planTestPlate(print: SlicedPrint, brush: Partial<BrushSettings> = {}): Plan {
  const settings = { ...defaultBrush, slowest: 1, ...brush };
  checkTrim(settings.trim);
  const c = centre(print.mask);
  const T = TEST_PLATE;
  if (Math.abs(c.width - T.width) > 1 || Math.abs(c.height - T.height) > 1) {
    throw new RefusedFile(`The test needs the 80 x 32 mm test plate, lying the long way left to right. This top face is ${Math.round(c.width)} x ${Math.round(c.height)} mm.`);
  }
  const runs: Run[] = [];
  const rows = Math.round(T.patch / settings.pitch);
  // Fast patches first: they add the least heat to their neighbours.
  [...T.speeds.keys()].reverse().forEach((i) => {
    const at = patchCentre(i), run: Run = [];
    const x0 = c.x + at.x - T.patch / 2, x1 = c.x + at.x + T.patch / 2;
    for (let j = 0; j <= rows; j++) {
      const y = c.y + at.y - T.patch / 2 + j * settings.pitch;
      const [a, b] = j % 2 ? [x1, x0] : [x0, x1];
      if (j) run.push({ x1: a, y1: y - settings.pitch, x2: a, y2: y, speed: settings.fastest });
      run.push({ x1: a, y1: y, x2: b, y2: y, speed: T.speeds[i] });
    }
    runs.push(run);
  });
  T.gaps.forEach((gap, i) => {
    const x = c.x + patchCentre(i).x;
    for (const y of [T.gapsY + gap / 2, T.gapsY - gap / 2]) runs.push([{ x1: x - 3, y1: c.y + y, x2: x + 3, y2: c.y + y, speed: 1.5 }]);
  });
  const heights = runs.map(() => settings.trim);
  T.heights.forEach((h, i) => {
    const x = c.x + (i - (T.heights.length - 1) / 2) * T.heightsStep, y = c.y + T.heightsY;
    runs.push([{ x1: x - T.heightsLength / 2, y1: y, x2: x + T.heightsLength / 2, y2: y, speed: 1 }]);
    heights.push(h);
  });
  let contactMm = 0, brushSeconds = 0;
  for (const m of runs.flat()) { const l = Math.hypot(m.x2 - m.x1, m.y2 - m.y1); contactMm += l; brushSeconds += l / m.speed; }
  return { runs, heights, settings, darkest: darkestShade(settings), contactMm, brushSeconds };
}
