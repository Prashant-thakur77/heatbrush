import { Board } from "./board";
import { $, minutes } from "./dom";
import { profile, samplePlate } from "./state";
import { setPicture } from "./burn";
import type { PlateInfo } from "./worker";

/** Seconds on the printer for each second here. */
const FASTER = 10;

export function startHand(open: (tab: string) => void): () => void {
  const canvas = $<HTMLCanvasElement>("hand-board");
  let plate: PlateInfo | undefined, board: Board | undefined;
  let at: { x: number; y: number } | undefined, was: { x: number; y: number } | undefined;
  let last = 0, spent = 0, raf = 0;

  const paint = () => {
    board!.paint();
    if (at) board!.nozzle(at.x, at.y);
    $("hand-clock").textContent = spent ? `${minutes(spent)} of printer time` : "Press on the wood and move slowly";
  };
  const spot = (e: PointerEvent) => { const r = canvas.getBoundingClientRect(); return board!.toBed(((e.clientX - r.left) / r.width) * canvas.width, ((e.clientY - r.top) / r.height) * canvas.height); };
  const tick = (now: number) => {
    if (!at || !was) return;
    const dt = Math.min(0.1, (now - last) / 1000) * FASTER;
    last = now;
    const mm = Math.hypot(at.x - was.x, at.y - was.y);
    const n = Math.max(1, Math.ceil(mm / 0.15));
    for (let i = 1; i <= n; i++) board!.hold(was.x + ((at.x - was.x) * i) / n, was.y + ((at.y - was.y) * i) / n, dt / n, 300);
    spent += dt;
    $("hand-speed").textContent = `${(mm / dt).toFixed(1)} mm/s`;
    was = at;
    paint();
    raf = requestAnimationFrame(tick);
  };
  const down = (p: { x: number; y: number }) => { at = was = p; last = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(tick); };
  const up = () => { cancelAnimationFrame(raf); at = was = undefined; if (board) paint(); $("hand-speed").textContent = "0.0 mm/s"; };

  canvas.addEventListener("pointerdown", (e) => { if (!board) return; canvas.setPointerCapture(e.pointerId); down(spot(e)); });
  canvas.addEventListener("pointermove", (e) => { if (at) at = spot(e); });
  for (const n of ["pointerup", "pointercancel", "blur"]) canvas.addEventListener(n, up);

  // Keyboard: space puts the nozzle down or lifts it, arrows move it.
  const keys: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] };
  let rest: { x: number; y: number } | undefined;
  canvas.addEventListener("keydown", (e) => {
    if (!board || !plate) return;
    if (e.key === " ") { e.preventDefault(); if (e.repeat) return; if (at) { rest = at; up(); board.nozzle(rest.x, rest.y); } else down(rest ?? { x: plate.x, y: plate.y }); }
    const k = keys[e.key];
    if (k) { e.preventDefault(); const p = at ?? rest ?? { x: plate.x, y: plate.y }; const q = { x: p.x + k[0], y: p.y + k[1] }; rest = q; if (at) at = q; else { board.paint(); board.nozzle(q.x, q.y); } }
  });
  $("hand-clear").addEventListener("click", () => { board?.clear(); spent = 0; if (board) paint(); });
  $("hand-use").addEventListener("click", () => {
    if (!board || !plate) return;
    // Only the plate itself, so the drawing keeps its place and size.
    const g = board.dose, i0 = Math.round((plate.x - plate.width / 2 - g.x0) / g.cell), j0 = Math.round((plate.y - plate.height / 2 - g.y0) / g.cell);
    const w = Math.round(plate.width / g.cell), h = Math.round(plate.height / g.cell), px = new Uint8ClampedArray(w * h * 4);
    let any = false;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const s = profile.curve.shade(g.data[(j + j0) * g.w + i + i0]);
      if (s > 0.05) any = true;
      const o = ((h - 1 - j) * w + i) * 4, v = 255 * (1 - s);
      px[o] = px[o + 1] = px[o + 2] = v; px[o + 3] = 255;
    }
    if (!any) { $("hand-clock").textContent = "Burn something first, then use it."; return; }
    setPicture({ width: w, height: h, data: px }, "My drawing", "drawing");
    open("burn");
  });
  profile.watch(() => { board?.setProfile(profile.curve); if (board) paint(); });

  return () => {
    if (plate) return;
    void samplePlate(true).then((p) => { plate = p; board = new Board(canvas, p.mask, profile.curve, p.grain); paint(); }, (e: Error) => { $("hand-clock").textContent = e.message; });
  };
}
