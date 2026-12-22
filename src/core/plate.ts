/** Flat plates to print and burn. All sizes in mm. */
export const SHAPES = ["plaque", "coaster", "tag", "heart", "test"] as const;
export type Shape = (typeof SHAPES)[number];

type Point = [number, number];

/** Outline, counter-clockwise, centred on 0,0. `size` is the width. */
export function outline(shape: Shape, size: number): Point[] {
  const pts: Point[] = [];
  if (shape === "coaster") {
    for (let i = 0; i < 128; i++) { const a = (i / 128) * 2 * Math.PI; pts.push([(size / 2) * Math.cos(a), (size / 2) * Math.sin(a)]); }
    return pts;
  }
  if (shape === "heart") {
    for (let i = 0; i < 160; i++) {
      const t = (i / 160) * 2 * Math.PI;
      pts.push([-16 * Math.sin(t) ** 3, 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)]);
    }
    const ys = pts.map((p) => p[1]);
    const mid = (Math.max(...ys) + Math.min(...ys)) / 2;
    return pts.map(([x, y]) => [(x * size) / 32, ((y - mid) * size) / 32]);
  }
  const w = size, h = shape === "tag" ? size * 0.5 : shape === "test" ? size * 0.4 : size;
  const r = shape === "tag" ? h * 0.22 : shape === "test" ? 0.5 : Math.min(6, size * 0.08);
  const corner = (cx: number, cy: number, from: number) => {
    for (let i = 0; i <= 12; i++) { const a = from + (i / 12) * (Math.PI / 2); pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); }
  };
  corner(w / 2 - r, h / 2 - r, 0);
  corner(-w / 2 + r, h / 2 - r, Math.PI / 2);
  corner(-w / 2 + r, -h / 2 + r, Math.PI);
  corner(w / 2 - r, -h / 2 + r, (3 * Math.PI) / 2);
  return pts;
}

/** Splits a simple polygon into triangles by cutting ears. */
export function triangulate(poly: Point[]): [number, number, number][] {
  const cross = (a: Point, b: Point, c: Point) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  const left = poly.map((_, i) => i);
  const out: [number, number, number][] = [];
  while (left.length > 3) {
    let cut = false;
    for (let k = 0; k < left.length; k++) {
      const ia = left[(k + left.length - 1) % left.length], ib = left[k], ic = left[(k + 1) % left.length];
      const a = poly[ia], b = poly[ib], c = poly[ic];
      if (cross(a, b, c) <= 1e-12) continue;
      if (left.some((i) => i !== ia && i !== ib && i !== ic && cross(a, b, poly[i]) >= 0 && cross(b, c, poly[i]) >= 0 && cross(c, a, poly[i]) >= 0)) continue;
      out.push([ia, ib, ic]);
      left.splice(k, 1);
      cut = true;
      break;
    }
    if (!cut) throw new Error("This outline crosses itself.");
  }
  out.push([left[0], left[1], left[2]]);
  return out;
}

/** Gap between the plates of a set, mm */
const GAP = 8;
/** The part of the bed a set may cover, mm. It leaves room for a prime tower and the brim. */
const BED = 230;

/** Middles of `count` equal plates laid out in rows, centred on 0,0. */
export function layout(shape: Shape, size: number, count: number): Point[] {
  const ys = outline(shape, size).map((p) => p[1]), tall = Math.max(...ys) - Math.min(...ys);
  const cols = Math.min(count, Math.max(1, Math.round(Math.sqrt((count * tall) / size)))), rows = Math.ceil(count / cols);
  if (cols * (size + GAP) - GAP > BED || rows * (tall + GAP) - GAP > BED) throw new Error(`${count} plates of ${size} mm do not fit on the bed. Make them smaller, or make fewer.`);
  return Array.from({ length: count }, (_, i) => [((i % cols) - (cols - 1) / 2) * (size + GAP), ((rows - 1) / 2 - Math.floor(i / cols)) * (tall + GAP)]);
}

/** Binary STL of one flat plate, or a set of equal ones, standing on Z = 0. */
export function plateStl(shape: Shape, size: number, thickness = 3, count = 1): Uint8Array<ArrayBuffer> {
  if (!(size >= 20 && size <= 250)) throw new Error("Plate size must be 20 to 250 mm.");
  if (!(Number.isInteger(count) && count >= 1 && count <= 20)) throw new Error("A set has 1 to 20 plates.");
  const one = outline(shape, size), cut = triangulate(one);
  const faces: [number, number, number][][] = [];
  for (const [dx, dy] of count === 1 ? [[0, 0]] : layout(shape, size, count)) {
    const p = one.map(([x, y]): Point => [x + dx, y + dy]);
    for (const [a, b, c] of cut) {
      faces.push([[...p[a], thickness], [...p[b], thickness], [...p[c], thickness]]);
      faces.push([[...p[a], 0], [...p[c], 0], [...p[b], 0]]);
    }
    p.forEach((a, i) => {
      const b = p[(i + 1) % p.length];
      faces.push([[...a, 0], [...b, 0], [...b, thickness]], [[...a, 0], [...b, thickness], [...a, thickness]]);
    });
  }
  const buf = new ArrayBuffer(84 + faces.length * 50);
  const view = new DataView(buf);
  view.setUint32(80, faces.length, true);
  let o = 84;
  for (const [a, b, c] of faces) {
    const u = b.map((v, i) => v - a[i]), v = c.map((q, i) => q - a[i]);
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const l = Math.hypot(...n) || 1;
    for (const q of [n.map((t) => t / l), a, b, c]) for (const t of q) { view.setFloat32(o, t, true); o += 4; }
    o += 2;
  }
  return new Uint8Array(buf);
}
