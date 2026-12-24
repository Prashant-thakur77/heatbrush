import { unzlibSync, zlibSync } from "fflate";
import type { Picture } from "./image";

/** Checksum used by PNG files and by our project files. */
const TABLE = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n; });
export function crc32(...parts: Uint8Array[]): number { let c = 0xffffffff; for (const p of parts) for (let i = 0; i < p.length; i++) c = TABLE[(c ^ p[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }

const SIGNATURE = [137, 80, 78, 71, 13, 10, 26, 10];
const guess = (a: number, b: number, c: number) => { const p = a + b - c, x = Math.abs(p - a), y = Math.abs(p - b), z = Math.abs(p - c); return x <= y && x <= z ? a : y <= z ? b : c; };

/** Writes a picture without any loss. A browser's canvas may round see-through colours, and a reopened project has to be exact. */
export function writePng({ width, height, data }: Picture): Uint8Array<ArrayBuffer> {
  let solid = true; for (let i = 3; i < data.length; i += 4) if (data[i] !== 255) { solid = false; break; }
  const n = solid ? 3 : 4, row = width * n, plain = new Uint8Array(row * height), out = new Uint8Array((row + 1) * height);
  for (let i = 0, o = 0; i < data.length; i += 4) { plain[o++] = data[i]; plain[o++] = data[i + 1]; plain[o++] = data[i + 2]; if (!solid) plain[o++] = data[i + 3]; }
  for (let y = 0; y < height; y++) {
    const at = y * row, to = y * (row + 1); out[to] = 4;
    for (let x = 0; x < row; x++) out[to + 1 + x] = plain[at + x] - guess(x >= n ? plain[at + x - n] : 0, y ? plain[at + x - row] : 0, x >= n && y ? plain[at + x - row - n] : 0);
  }
  const head = new Uint8Array(13), h = new DataView(head.buffer); h.setUint32(0, width); h.setUint32(4, height); head[8] = 8; head[9] = solid ? 2 : 6;
  const chunks = ([["IHDR", head], ["IDAT", zlibSync(out)], ["IEND", new Uint8Array(0)]] as const).map(([name, body]) => {
    const type = Uint8Array.from(name, (c) => c.charCodeAt(0)), c = new Uint8Array(12 + body.length), v = new DataView(c.buffer);
    v.setUint32(0, body.length); c.set(type, 4); c.set(body, 8); v.setUint32(8 + body.length, crc32(type, body)); return c;
  });
  const all = new Uint8Array(8 + chunks.reduce((s, c) => s + c.length, 0)); all.set(SIGNATURE); let o = 8; for (const c of chunks) { all.set(c, o); o += c.length; }
  return all;
}

/** Reads the PNG files `writePng` makes, and only those. Anything else is an error. */
export function readPng(file: Uint8Array, mostPixels: number): Picture {
  const v = new DataView(file.buffer, file.byteOffset, file.byteLength), bad = (): never => { throw new Error("not one of our pictures"); };
  if (file.length < 57 || SIGNATURE.some((b, i) => file[i] !== b) || v.getUint32(8) !== 13) bad();
  const width = v.getUint32(16), height = v.getUint32(20), n = file[25] === 2 ? 3 : file[25] === 6 ? 4 : bad(), size = v.getUint32(33);
  if (!width || !height || width * height > mostPixels || file[24] !== 8 || String.fromCharCode(...file.subarray(37, 41)) !== "IDAT" || 41 + size > file.length) bad();
  const row = width * n, raw = unzlibSync(file.subarray(41, 41 + size), { out: new Uint8Array((row + 1) * height) }), plain = new Uint8Array(row * height), data = new Uint8ClampedArray(width * height * 4).fill(255);
  for (let y = 0; y < height; y++) {
    const at = y * row, from = y * (row + 1); if (raw[from] !== 4) bad();
    for (let x = 0; x < row; x++) plain[at + x] = raw[from + 1 + x] + guess(x >= n ? plain[at + x - n] : 0, y ? plain[at + x - row] : 0, x >= n && y ? plain[at + x - row - n] : 0);
  }
  for (let i = 0, o = 0; o < plain.length; i += 4) { data[i] = plain[o++]; data[i + 1] = plain[o++]; data[i + 2] = plain[o++]; if (n === 4) data[i + 3] = plain[o++]; }
  return { width, height, data };
}
