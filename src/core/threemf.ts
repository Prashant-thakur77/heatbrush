import { strFromU8, unzipSync } from "fflate";
import { RefusedFile } from "./gcode";

/** G-code text from a .gcode file or a sliced .3mf file. */
export function sliceText(bytes: Uint8Array, name: string): string {
  if (!/\.3mf$/i.test(name)) return new TextDecoder().decode(bytes);
  let files: Record<string, Uint8Array>;
  try { files = unzipSync(bytes, { filter: (f) => /^Metadata\/plate_\d+\.gcode$/.test(f.name) }); } catch { throw new RefusedFile("This 3MF file is damaged. Export it again."); }
  const names = Object.keys(files);
  if (names.length !== 1) throw new RefusedFile(names.length ? "This 3MF holds more than one plate. Export one plate at a time." : "This 3MF holds no sliced plate. Slice it first, then export the sliced file.");
  return strFromU8(files[names[0]]);
}
