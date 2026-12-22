import make from "qrcode-generator";
import type { Picture } from "./image";

/** Bare squares around the code. Scanners need them to find it. */
const QUIET = 4;
/** Pixels per square in the picture */
const PX = 12;

/** Smallest square of a code that still reads back from the predicted burn, mm */
export const QR_SQUARE = 1.6;

export interface Code { picture: Picture; /** Squares along one side, with the bare border */ squares: number }

/** Turns a link or a short text into a QR code to burn. Level M still reads with about 15% of it damaged. */
export function qrCode(text: string): Code {
  const t = text.trim();
  if (!t) throw new Error("Write a link or a short text for the code.");
  const q = make(0, "M");
  // The package reads one byte per letter, so other scripts are turned into bytes first.
  q.addData(unescape(encodeURIComponent(t)), "Byte");
  try { q.make(); } catch { throw new Error("This text is too long for a code. Use a shorter link."); }
  const n = q.getModuleCount(), squares = n + 2 * QUIET, size = squares * PX, data = new Uint8ClampedArray(size * size * 4).fill(255);
  for (let y = 0; y < n * PX; y++) for (let x = 0; x < n * PX; x++) if (q.isDark(Math.floor(y / PX), Math.floor(x / PX))) { const o = ((y + QUIET * PX) * size + x + QUIET * PX) * 4; data[o] = data[o + 1] = data[o + 2] = 0; }
  return { picture: { width: size, height: size, data }, squares };
}
