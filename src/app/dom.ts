import { isSvg, readSvg } from "./svg";
export const $ = <T extends HTMLElement = HTMLElement>(id: string): T => {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Missing #${id}`);
  return el as T;
};

export function save(data: string | Uint8Array<ArrayBuffer>, name: string, type = "text/plain"): void {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([data], { type }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
}

/** Tries once more after a moment, for files that got lost on the way. */
export const again = <T>(get: () => Promise<T>): Promise<T> => get().catch(() => new Promise((ok) => setTimeout(ok, 900)).then(get));

export const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

export function minutes(seconds: number): string {
  const m = Math.round(seconds / 60);
  return m < 1 ? "under 1 min" : m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")} min`;
}

/** Lets a box take a dropped file or a chosen one. */
export function fileBox(box: HTMLElement, input: HTMLInputElement, take: (f: File) => void): void {
  input.addEventListener("change", () => { const f = input.files?.[0]; if (f) take(f); input.value = ""; });
  for (const n of ["dragenter", "dragover"]) box.addEventListener(n, (e) => { e.preventDefault(); box.classList.add("over"); });
  for (const n of ["dragleave", "drop"]) box.addEventListener(n, () => box.classList.remove("over"));
  box.addEventListener("drop", (e) => { e.preventDefault(); const f = e.dataTransfer?.files[0]; if (f) take(f); });
}
// A file dropped beside a box must not replace the page.
for (const n of ["dragover", "drop"]) window.addEventListener(n, (e) => e.preventDefault());

const MOST = 1600;

/** Decodes a picture in the browser and shrinks very large ones. */
export async function readPictureFile(f: Blob): Promise<ImageData> {
  if (isSvg(f)) return readSvg(f);
  let bmp: ImageBitmap;
  try { bmp = await createImageBitmap(f); } catch { throw new Error("This picture could not be opened. Use a PNG, JPEG, WebP or SVG file."); }
  const k = Math.min(1, MOST / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(bmp.width * k));
  c.height = Math.max(1, Math.round(bmp.height * k));
  const g = c.getContext("2d", { willReadFrequently: true })!;
  g.imageSmoothingQuality = "high";
  g.drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close();
  return g.getImageData(0, 0, c.width, c.height);
}

/** Draws a name or a short line of text as a picture. */
export async function textPicture(text: string): Promise<ImageData> {
  const c = document.createElement("canvas"), g = c.getContext("2d", { willReadFrequently: true })!, font = "880 200px Archivo, sans-serif";
  await document.fonts.load(font, text).catch(() => []);
  g.font = font;
  const m = g.measureText(text), pad = 26;
  c.width = Math.ceil(m.actualBoundingBoxLeft + m.actualBoundingBoxRight + pad * 2);
  c.height = Math.ceil(m.actualBoundingBoxAscent + m.actualBoundingBoxDescent + pad * 2);
  g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = "#000"; g.font = font;
  g.fillText(text, m.actualBoundingBoxLeft + pad, m.actualBoundingBoxAscent + pad);
  return g.getImageData(0, 0, c.width, c.height);
}
