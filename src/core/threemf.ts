import { strFromU8, unzipSync } from "fflate";
import { RefusedFile } from "./gcode";

/** The menu words are the ones in Snapmaker Orca. */
const NOT_SLICED = "This 3MF is not sliced yet, and HeatBrush does not slice. Open it in Snapmaker Orca, choose the U1, press “Slice plate”, then “Export plate sliced file”, and add that file here.";

/** G-code text from a .gcode file or a sliced .3mf file. */
export function sliceText(bytes: Uint8Array, name: string): string {
  if (!/\.3mf$/i.test(name)) return new TextDecoder().decode(bytes);
  let files: Record<string, Uint8Array>;
  try { files = unzipSync(bytes, { filter: (f) => /^Metadata\/plate_\d+\.gcode$/.test(f.name) }); } catch { throw new RefusedFile("This 3MF file is damaged. Export it again."); }
  const names = Object.keys(files);
  if (names.length !== 1) throw new RefusedFile(names.length ? "This 3MF holds more than one plate. Export one plate at a time." : NOT_SLICED);
  return strFromU8(files[names[0]]);
}
