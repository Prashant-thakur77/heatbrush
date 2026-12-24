/** THIN is about 1.1 mm on a picture 60 mm wide: a line that thin still burns without gaps. */
const SIDE = 1600, THIN = 30;

export const isSvg = (f: Blob): boolean => f.type === "image/svg+xml" || (f instanceof File && /\.svg$/i.test(f.name));

/**
 * Opens a drawing made of lines, as laser and pen programs save them. It has no size in pixels, so it is drawn large and cut to what is on the page.
 * The browser shows it as a picture: scripts in it do not run and it cannot load anything.
 */
export async function readSvg(f: Blob): Promise<ImageData> {
  const doc = new DOMParser().parseFromString(await f.text(), "image/svg+xml"), root = doc.documentElement;
  if (root.localName !== "svg" || doc.querySelector("parsererror")) throw new Error("This SVG file could not be opened. Save it again as a plain SVG, or as a PNG.");
  // A picture that is only linked cannot load here, and would leave a broken sign behind.
  for (const i of doc.querySelectorAll("image")) if (!/^data:/.test(i.getAttribute("href") ?? i.getAttribute("xlink:href") ?? "")) i.remove();
  const box = (root.getAttribute("viewBox") ?? "").trim().split(/[\s,]+/).map(Number), side = (n: number, name: string) => (box[n] > 0 ? box[n] : parseFloat(root.getAttribute(name) ?? ""));
  const w = side(2, "width"), h = side(3, "height");
  if (!(w > 0 && h > 0)) throw new Error("This SVG file does not say how large it is. Save it again as a plain SVG, or as a PNG.");
  if (!root.hasAttribute("viewBox")) root.setAttribute("viewBox", `0 0 ${w} ${h}`);
  const k = SIDE / Math.max(w, h), W = Math.max(1, Math.round(w * k)), H = Math.max(1, Math.round(h * k));
  root.setAttribute("width", String(W)); root.setAttribute("height", String(H));
  const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(doc)], { type: "image/svg+xml" })), image = new Image();
  try {
    image.src = url; await image.decode();
    const first = paper(W, H); first.drawImage(image, 0, 0, W, H);
    const ink = inkOf(first.getImageData(0, 0, W, H));
    if (!ink) throw new Error("Nothing dark was found in this SVG file. HeatBrush burns dark lines and shapes and leaves white bare.");
    // Cut to the drawing, then draw it again at full size, so a small drawing on a large page keeps its edges.
    const pad = 0.03 * Math.max(ink.w, ink.h) + 2, zoom = Math.min(8, SIDE / (Math.max(ink.w, ink.h) + 2 * pad)), out = paper(Math.round((ink.w + 2 * pad) * zoom), Math.round((ink.h + 2 * pad) * zoom));
    // Lines for a laser are often a hair wide. The nozzle is not, so they are drawn as wide as it can follow, but never so wide that a dense drawing fills up.
    const wide = ink.wide * zoom, grow = Math.max(0, (Math.min(THIN, wide / (2 * ink.share)) - wide) / 2), turns = grow > 0 ? 16 : 0;
    for (let i = 0; i <= turns; i++) { const a = (2 * Math.PI * i) / 16, r = i ? grow : 0; out.drawImage(image, (pad - ink.x) * zoom + r * Math.cos(a), (pad - ink.y) * zoom + r * Math.sin(a), W * zoom, H * zoom); }
    return out.getImageData(0, 0, out.canvas.width, out.canvas.height);
  } catch (e) { throw e instanceof DOMException ? new Error("This SVG file could not be opened. Save it again as a plain SVG, or as a PNG.") : e; } finally { URL.revokeObjectURL(url); }
}

function paper(w: number, h: number): CanvasRenderingContext2D {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  const g = c.getContext("2d", { willReadFrequently: true })!; g.fillStyle = "#fff"; g.fillRect(0, 0, w, h); return g;
}

/** Where the dark parts are, how much of that box they fill, and how wide their lines are on average: twice the area for each step along the edge. */
function inkOf({ data, width: w, height: h }: ImageData): { x: number; y: number; w: number; h: number; wide: number; share: number } | undefined {
  const dark = (x: number, y: number) => 1 - (data[(y * w + x) * 4] + data[(y * w + x) * 4 + 1] + data[(y * w + x) * 4 + 2]) / 765, on = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && dark(x, y) > 0.08;
  let x0 = w, x1 = -1, y0 = h, y1 = -1, area = 0, edge = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (on(x, y)) { area += dark(x, y); if (!on(x - 1, y) || !on(x + 1, y) || !on(x, y - 1) || !on(x, y + 1)) edge++; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  return area ? { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1, wide: (2 * area) / edge, share: area / ((x1 - x0 + 1) * (y1 - y0 + 1)) } : undefined;
}
