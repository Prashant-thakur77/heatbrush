import { readFileSync } from "node:fs";
import { PNG } from "pngjs";
import jpeg from "jpeg-js";
import type { Picture } from "../core/image";

export function readPicture(path: string): Picture {
  const bytes = readFileSync(path);
  if (bytes[0] === 0x89 && bytes[1] === 0x50) { const p = PNG.sync.read(bytes); return { width: p.width, height: p.height, data: p.data }; }
  if (bytes[0] === 0xff && bytes[1] === 0xd8) return jpeg.decode(bytes, { useTArray: true, maxMemoryUsageInMB: 1024 });
  throw new Error("Pictures must be PNG or JPEG files.");
}
