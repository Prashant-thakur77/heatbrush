import type { Picture } from "../src/core/image";
import type { Plan } from "../src/core/plan";
import type { Profile } from "../src/core/heat";
import type { Grid } from "../src/core/grid";
import { shadesFrom } from "../src/core/render";
import { plateToPhoto, type Point } from "../src/core/calibrate";
import { TEST_PLATE } from "../src/core/testplate";
import { sample } from "../src/core/grid";

/** Draws the burned test plate as a camera would see it: tilted, unevenly lit and noisy. */
export function fakePhoto(plan: Plan, like: Grid, c: { x: number; y: number }, truth: Pick<Profile, "colour"> & (Profile | { shades: Grid }), corners: Point[], opts: { /** How much darker the right side is, 0 to 1 */ light: number; noise: number; w?: number; h?: number; /** Colour of the light, 1 is neutral */ lamp?: [number, number, number]; /** Brightness of the whole photo */ dim?: number }): Picture {
  const lamp = opts.lamp ?? [1, 1, 1], dim = opts.dim ?? 1, w = opts.w ?? 1000, h = opts.h ?? 600;
  const shades = "shades" in truth ? truth.shades : shadesFrom(plan.runs.flat(), like, plan.settings.temp, truth);
  const data = new Uint8ClampedArray(w * h * 4).fill(255);
  const map = plateToPhoto(corners);
  let seed = 7;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647 + (seed = (seed * 16807) % 2147483647) / 2147483647 - 1);
  // Forward mapping with fine steps is enough for a test picture.
  for (let v = -TEST_PLATE.height / 2; v <= TEST_PLATE.height / 2; v += 0.04) for (let u = -TEST_PLATE.width / 2; u <= TEST_PLATE.width / 2; u += 0.04) {
    const p = map(u, v), X = Math.round(p.x), Y = Math.round(p.y);
    if (X < 0 || Y < 0 || X >= w || Y >= h) continue;
    const rgb = truth.colour(sample(shades, c.x + u, c.y + v));
    const light = 1 - opts.light * (X / w);
    const n = rand() * opts.noise;
    data.set(rgb.map((q, i) => q * light * dim * lamp[i] + n), (Y * w + X) * 4);
  }
  return { width: w, height: h, data };
}
