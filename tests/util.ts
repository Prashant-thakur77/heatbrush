import { readFileSync } from "node:fs";
import type { Picture } from "../src/core/image";

export const fixture = (name: string) => readFileSync(new URL(`./fixtures/${name}.gcode`, import.meta.url), "utf8");

/** Smooth grey test card: a ramp on top, blocks below. */
export function card(w = 120, h = 120): Picture {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const v = y < h / 2 ? (x / (w - 1)) * 255 : (Math.floor(x / 15) + Math.floor(y / 15)) % 2 ? 235 : 20;
    data.set([v, v, v, 255], (y * w + x) * 4);
  }
  return { width: w, height: h, data };
}

export const flat = (v: number): Picture => ({ width: 8, height: 8, data: new Uint8ClampedArray(8 * 8 * 4).map((_, i) => (i % 4 === 3 ? 255 : v)) });
