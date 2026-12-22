import { calm } from "../app/dom";
import { COINS, drawCoin, onCoin, owned, type Coin } from "./coins";
import { fit } from "./rows";
import { clack } from "./sound";

interface Disc { coin: Coin; face: HTMLCanvasElement; x: number; y: number; vx: number; vy: number; a: number; w: number; r: number; pop: number; inside?: boolean }

/** Coins that fall on the board, roll, knock and pile up. Pick one up and throw it. */
export function startYard(c: HTMLCanvasElement, told: (coin: Coin, found: boolean) => void): { drop: () => void; shake: () => void; wake: () => void } {
  const g = c.getContext("2d")!; let W = 1, H = 1, k = 1, discs: Disc[] = [], raf = 0, last = 0, still = 0, held: { d: Disc; x: number; y: number; px: number; py: number; t: number; moved: number } | undefined;
  const size = () => { fit(c); k = c.width / c.clientWidth; W = c.clientWidth; H = c.clientHeight; };
  const radius = (i: number) => Math.min(W * 0.098, H * 0.24, 92) * [1, 0.86, 1.08, 0.94, 1.12, 1.02, 0.9, 1.06][i % 8];
  const skin = (d: Disc) => drawCoin(d.face, Math.round(d.r * 2 * k), d.coin, owned().has(d.coin.key));

  function step(dt: number): number {
    let most = 0;
    for (const d of discs) {
      if (held?.d === d) { d.vx = (held.x - d.x) / dt * 0.5; d.vy = (held.y - d.y) / dt * 0.5; const v = Math.hypot(d.vx, d.vy), top = 3800; if (v > top) { d.vx *= top / v; d.vy *= top / v; } } else d.vy += 2300 * dt;
      d.x += d.vx * dt; d.y += d.vy * dt; d.a += d.w * dt; d.vx *= 0.9994; d.w *= 0.997;
    }
    for (let n = 0; n < 3; n++) {
      for (let i = 0; i < discs.length; i++) for (let j = i + 1; j < discs.length; j++) {
        const a = discs[i], b = discs[j], dx = b.x - a.x, dy = b.y - a.y, q = Math.hypot(dx, dy) || 1, deep = a.r + b.r - q; if (deep <= 0) continue;
        const nx = dx / q, ny = dy / q, ma = held?.d === a ? 0 : 1 / (a.r * a.r), mb = held?.d === b ? 0 : 1 / (b.r * b.r), m = ma + mb || 1;
        a.x -= nx * deep * (ma / m); a.y -= ny * deep * (ma / m); b.x += nx * deep * (mb / m); b.y += ny * deep * (mb / m);
        const vn = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny; if (vn >= 0) continue;
        if (n === 0 && vn < -90) clack(-vn / 1500, 60 / Math.min(a.r, b.r) + 0.35);
        const jn = (-(1 + (vn < -60 ? 0.34 : 0)) * vn) / m; a.vx -= jn * ma * nx; a.vy -= jn * ma * ny; b.vx += jn * mb * nx; b.vy += jn * mb * ny;
        const slip = (b.vx - a.vx) * -ny + (b.vy - a.vy) * nx - a.w * a.r - b.w * b.r, f = slip * 0.09; a.w += f / a.r; b.w += f / b.r; a.vx += f * -ny * 0.4; a.vy += f * nx * 0.4; b.vx -= f * -ny * 0.4; b.vy -= f * nx * 0.4;
      }
      for (const d of discs) {
        if (d.y > H - d.r) { d.y = H - d.r; if (d.vy > 0) { if (n === 0 && d.vy > 90) clack(d.vy / 1500, 60 / d.r + 0.2); d.vy *= d.vy > 60 ? -0.36 : 0; } const s = d.vx - d.w * d.r; d.vx -= s * 0.05; d.w += (s * 0.1) / d.r; d.vx *= 0.996; }
        if (d.y > d.r) d.inside = true; else if (d.inside) { d.y = d.r; if (d.vy < 0) d.vy *= -0.3; }
        for (const [edge, side] of [[d.r, -1], [W - d.r, 1]]) if ((d.x - edge) * side > 0) { d.x = edge; if (d.vx * side > 0) { if (n === 0) clack(Math.abs(d.vx) / 1500); d.vx *= -0.4; } }
      }
    }
    for (const d of discs) most = Math.max(most, Math.hypot(d.vx, d.vy), Math.abs(d.w) * d.r);
    return most;
  }
  function draw(): void {
    g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, W, H);
    for (const d of discs) {
      const r = d.r * (1 + 0.16 * d.pop);
      g.fillStyle = "#7d3a1c44"; g.beginPath(); g.ellipse(d.x, H - 2, r * Math.max(0.1, 0.9 - (H - d.y) / H * 0.6), 4, 0, 0, 7); g.fill();
      g.fillStyle = "#8d7044"; g.beginPath(); g.arc(d.x, d.y + r * 0.07, r, 0, 7); g.fill();
      g.save(); g.translate(d.x, d.y); g.rotate(d.a); g.drawImage(d.face, -r, -r, r * 2, r * 2); g.restore();
    }
  }
  function frame(now: number): void {
    const dt = Math.min(0.032, (now - last) / 1000); last = now; let most = 0;
    for (let i = 0; i < 4; i++) most = step(Math.max(0.001, dt / 4));
    for (const d of discs) { d.pop *= 0.9; if (d.pop < 0.01) d.pop = 0; else most = 99; }
    draw(); still = most < 9 && !held ? still + 1 : 0;
    raf = still < 30 && seen ? requestAnimationFrame(frame) : 0;
  }
  let seen = false; const wake = () => { still = 0; if (!raf && seen && discs.length) { last = performance.now(); raf = requestAnimationFrame(frame); } };
  function drop(): void {
    size();
    discs = COINS.map((coin, i) => { const r = radius(i); return { coin, face: document.createElement("canvas"), r, x: W * ((((i * 3) % 8) + 0.7) / 8.4) + (i % 2) * 14, y: -r - i * r * 1.5, vx: (i % 3 - 1) * 60, vy: 0, a: i * 2.1, w: (i % 2 ? 1 : -1) * 2, pop: 0 }; });
    void Promise.all(discs.map(skin)).then(() => {
      if (!calm()) { wake(); return; }
      for (let i = 0; i < 1500; i++) step(0.006); for (const d of discs) d.a = 0; draw();
    });
  }
  const at = (e: PointerEvent) => { const r = c.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  const under = (p: { x: number; y: number }) => discs.find((d) => Math.hypot(d.x - p.x, d.y - p.y) < d.r);
  c.addEventListener("pointerdown", (e) => { const p = at(e), d = under(p); if (!d) return; e.preventDefault(); c.setPointerCapture(e.pointerId); c.classList.add("held"); held = { d, ...p, px: p.x, py: p.y, t: e.timeStamp, moved: 0 }; wake(); });
  c.addEventListener("touchstart", (e) => { const r = c.getBoundingClientRect(), t = e.touches[0]; if (under({ x: t.clientX - r.left, y: t.clientY - r.top })) e.preventDefault(); }, { passive: false });
  c.addEventListener("pointermove", (e) => { const p = at(e); if (!held) { c.style.cursor = under(p) ? "" : "default"; return; } held.moved += Math.hypot(p.x - held.x, p.y - held.y); held.x = p.x; held.y = Math.max(held.d.r, Math.min(H - held.d.r, p.y)); });
  for (const n of ["pointerup", "pointercancel"]) c.addEventListener(n, () => { if (!held) return; const h = held; held = undefined; c.classList.remove("held"); if (h.moved < 8) { h.d.vy = -760; h.d.w = 9; h.d.pop = 1; clack(0.6); told(h.d.coin, owned().has(h.d.coin.key)); } wake(); });
  const shake = () => { for (const d of discs) { d.vy = -900 - Math.random() * 700; d.vx = (Math.random() - 0.5) * 900; d.w = (Math.random() - 0.5) * 18; } wake(); if (calm()) { for (let i = 0; i < 1500; i++) step(0.006); draw(); } };
  onCoin((key) => { const d = discs.find((q) => q.coin.key === key); if (d) { d.pop = 1; void skin(d).then(() => { draw(); wake(); }); } });
  let first = true; new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (!seen) return; if (first) { first = false; drop(); } else wake(); }, { threshold: 0.25 }).observe(c);
  let w = innerWidth; addEventListener("resize", () => { if (innerWidth === w || first) return; w = innerWidth; drop(); });
  return { drop, shake, wake };
}
