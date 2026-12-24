import type { Head, Pose } from "./stage";

/** The same plate without 3D, for browsers that cannot draw it. */
export class FlatStage {
  readonly texture = { needsUpdate: false };
  private p?: Pose; private h?: Head; private left = 0; private top = 0; private px = 0;
  private canvas: HTMLCanvasElement;
  constructor(canvas: HTMLCanvasElement, readonly face: HTMLCanvasElement) {
    // A canvas that 3D has already claimed cannot be drawn on in 2D, so a fresh one takes its place.
    if (!canvas.getContext("2d")) { const fresh = canvas.cloneNode() as HTMLCanvasElement; canvas.replaceWith(fresh); canvas = fresh; }
    this.canvas = canvas; this.resize();
  }
  resize(): void { const k = Math.min(2, devicePixelRatio || 1); this.canvas.width = this.canvas.clientWidth * k; this.canvas.height = this.canvas.clientHeight * k; if (this.p) this.look(this.p); }
  look(p: Pose): void { this.p = p; const w = this.canvas.clientWidth, h = this.canvas.clientHeight; this.px = p.size * Math.min(w, h * 0.92); this.left = p.at[0] * w - this.px / 2; this.top = p.at[1] * h - this.px / 2; }
  head(_: number, h: Head, reach = 1): void { this.h = reach > 0.5 ? h : undefined; }
  under(x: number, y: number) { const r = this.canvas.getBoundingClientRect(); return { x: ((x - r.left - this.left) / this.px) * 70 - 35, y: 35 - ((y - r.top - this.top) / this.px) * 70 }; }
  corners() { return { left: this.left, top: this.top, right: this.left + this.px, bottom: this.top + this.px }; }
  private bare = false; plain(on: boolean): void { this.bare = on; }
  render(): void {
    const g = this.canvas.getContext("2d")!, k = this.canvas.width / this.canvas.clientWidth;
    g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, this.canvas.clientWidth, this.canvas.clientHeight); if (this.bare) return;
    g.save(); g.beginPath(); g.roundRect(this.left, this.top, this.px, this.px, this.px / 10); g.clip(); g.drawImage(this.face, this.left, this.top, this.px, this.px); g.restore();
    if (this.h && this.h.up < 5) { g.fillStyle = "#f2562b"; g.beginPath(); g.arc(this.left + ((this.h.x + 35) / 70) * this.px, this.top + ((35 - this.h.y) / 70) * this.px, 8, 0, 7); g.fill(); }
  }
}
