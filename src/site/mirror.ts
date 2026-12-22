import { $, calm, readPictureFile, save } from "../app/dom";
import { hand } from "./hand-over";
import { drawnTone, fit, paintRows, run, type Tone } from "./rows";
import { hiss } from "./sound";

/** A camera picture in burned rows, live. Until then a drawn face looks at the pointer. */
export function startMirror(): void {
  const c = $<HTMLCanvasElement>("mirror-view"), acts = $("mirror-acts"), say = $("mirror-say"), S = 240;
  const small = document.createElement("canvas"); small.width = small.height = S; const g = small.getContext("2d", { willReadFrequently: true })!;
  const video = document.createElement("video"); video.muted = true; video.playsInline = true;
  let stream: MediaStream | undefined, mode: "face" | "live" | "still" = "face", raf = 0, seen = false, last = 0, tone: Tone | undefined, low = 0, high = 255, still: HTMLCanvasElement | undefined;
  const look = { x: 0, y: 0, tx: 0, ty: 0, blink: 0 };
  const rows = () => (c.clientWidth < 420 ? 52 : 72);
  const paint = (t: Tone, part = 1) => {
    paintRows(c, t, { colour: "#4f371f", hot: "#f04e23", part, least: 0.05 });
  };
  // The workshop cat. It watches the pointer and blinks.
  const face = () => drawnTone(rows(), 260, 1, (q, w, h) => {
    const lx = look.x, ly = look.y, X = 50 + lx * 3, Y = 56 + ly * 2, fur = "#8f8f8f", dark = "#1a1a1a", blob = (x: number, y: number, a: number, b: number, c: string, r = 0) => { q.fillStyle = c; q.beginPath(); q.ellipse(x, y, a, b, r, 0, 7); q.fill(); };
    q.fillStyle = "#fff"; q.fillRect(0, 0, w, h); blob(50, 112, 37, 30, fur);
    for (const s of [-1, 1]) { const ear = (k: number, c: string) => { q.fillStyle = c; q.beginPath(); q.moveTo(X + s * (31 - k * 3), Y - 6); q.lineTo(X + s * (29 - k * 2), Y - 44 + k * 9); q.lineTo(X + s * (6 + k * 5), Y - 24 + k * 2); q.fill(); }; ear(0, dark); ear(1, "#c9c9c9"); }
    blob(X, Y, 33, 28, fur); for (const [x, t] of [[-7, 13], [0, 17], [7, 13]]) { q.fillStyle = dark; q.beginPath(); q.moveTo(X + x - 2.6, Y - 28); q.lineTo(X + x + 2.6, Y - 28); q.lineTo(X + x * 0.9, Y - 28 + t); q.fill(); }
    for (const s of [-1, 1]) for (const t of [0, 1]) { q.fillStyle = dark; q.beginPath(); q.moveTo(X + s * 33, Y + 1 + t * 8); q.lineTo(X + s * 32, Y + 5 + t * 8); q.lineTo(X + s * 21, Y + 5 + t * 6); q.fill(); }
    blob(X + lx * 2, Y + 13, 13.5, 10, "#fff");
    for (const s of [-1, 1]) { const ex = X + s * 13.5 + lx * 3, ey = Y - 4 + ly * 2, open = Math.max(0.1, 1 - look.blink); blob(ex, ey, 9.4, 8.6 * open + 0.6, dark); blob(ex, ey, 7.6, 7 * open, "#fff"); if (open > 0.35) blob(ex + lx * 3, ey + ly * 2.4, 3.4, 5.6 * open, dark); }
    const nx = X + lx * 5, ny = Y + 8 + ly * 2; q.fillStyle = dark; q.beginPath(); q.moveTo(nx - 4.5, ny - 2.5); q.lineTo(nx + 4.5, ny - 2.5); q.lineTo(nx, ny + 2.5); q.fill(); q.strokeStyle = dark; q.lineWidth = 2.2; q.lineCap = "round"; for (const s of [-1, 1]) { q.beginPath(); q.arc(nx + s * 4, ny + 4.5, 4, s < 0 ? 0 : Math.PI, s < 0 ? Math.PI * 0.85 : Math.PI * 0.15, s > 0); q.stroke(); }
    q.lineWidth = 1.3; for (const s of [-1, 1]) for (const a of [-3, 2, 7]) { q.beginPath(); q.moveTo(nx + s * 14, ny + 2 + a * 0.4); q.lineTo(nx + s * 42, ny - 2 + a * 1.4); q.stroke(); }
  });
  /** The middle square, mirrored, with light and dark spread out over the browns. */
  const shoot = (source: CanvasImageSource, w: number, h: number, flip: boolean): Tone => {
    const q = Math.min(w, h); g.save(); if (flip) { g.translate(S, 0); g.scale(-1, 1); } g.drawImage(source, (w - q) / 2, (h - q) / 2, q, q, 0, 0, S, S); g.restore();
    const px = g.getImageData(0, 0, S, S).data, R = rows(), C = 240, data = new Float32Array(R * C), band = S / R; let lo = 255, hi = 0; const all = new Float32Array(R * C);
    for (let r = 0; r < R; r++) for (let x = 0; x < C; x++) { let s = 0, n = 0; for (let y = Math.floor(r * band); y < (r + 1) * band && y < S; y++) { const o = (y * S + x) * 4; s += px[o] * 0.3 + px[o + 1] * 0.59 + px[o + 2] * 0.11; n++; } all[r * C + x] = s / n; }
    const sorted = Float32Array.from(all.filter((_, i) => i % 17 === 0)).sort(); lo = sorted[Math.floor(sorted.length * 0.03)]; hi = sorted[Math.floor(sorted.length * 0.97)]; low += (lo - low) * 0.15; high += (hi - high) * 0.15; const span = Math.max(30, high - low);
    for (let i = 0; i < all.length; i++) { const v = Math.min(1, Math.max(0, 1 - (all[i] - low) / span)); data[i] = v ** 1.25; }
    return { rows: R, cols: C, data };
  };
  const frame = (now: number) => {
    raf = seen && mode !== "still" ? requestAnimationFrame(frame) : 0; if (now - last < 40) return; last = now;
    if (mode === "live") { if (video.readyState >= 2) { tone = shoot(video, video.videoWidth, video.videoHeight, true); paint(tone); } return; }
    look.x += (look.tx - look.x) * 0.14; look.y += (look.ty - look.y) * 0.14; const b = now % 4200; look.blink = b < 200 ? Math.sin((b / 200) * Math.PI) : 0;
    const key = `${look.x.toFixed(2)} ${look.y.toFixed(2)} ${look.blink.toFixed(1)}`; if (key !== was) { was = key; paint(face()); }
  };
  let was = ""; const wake = () => { if (!raf && seen) raf = requestAnimationFrame(frame); };
  window.addEventListener("pointermove", (e) => { if (!seen || mode !== "face") return; const r = c.getBoundingClientRect(); look.tx = Math.max(-1, Math.min(1, (e.clientX - r.left - r.width / 2) / r.width)); look.ty = Math.max(-1, Math.min(1, (e.clientY - r.top - r.height / 2) / r.height)); }, { passive: true });
  const off = () => { stream?.getTracks().forEach((t) => t.stop()); stream = undefined; };
  const button = (text: string, main: boolean, f: () => void) => { const b = document.createElement("button"); b.type = "button"; b.className = main ? "btn" : "btn ghost"; b.textContent = text; b.addEventListener("click", f); return b; };
  const pick = document.createElement("input"); pick.type = "file"; pick.accept = "image/*"; pick.hidden = true; pick.addEventListener("change", async () => { const f = pick.files?.[0]; pick.value = ""; if (!f) return; try { const p = await readPictureFile(f), k = document.createElement("canvas"); k.width = p.width; k.height = p.height; k.getContext("2d")!.putImageData(p, 0, 0); low = 0; high = 255; for (let i = 0; i < 40; i++) tone = shoot(k, p.width, p.height, false); freeze(); } catch (e) { say.textContent = (e as Error).message; } });
  c.after(pick);
  const start = async () => {
    say.textContent = "Your browser will ask first.";
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 } }, audio: false });
      video.srcObject = stream; await video.play(); mode = "live"; say.textContent = "That is you. Pull a face, then hold still."; buttons(); wake();
    } catch { say.textContent = "No camera here, or it was turned down. A photo works too."; }
  };
  function freeze(): void {
    if (!tone) return; still = document.createElement("canvas"); still.width = still.height = S; still.getContext("2d")!.drawImage(small, 0, 0);
    off(); mode = "still"; buttons(); say.textContent = "Burning you, row by row."; hiss(0.7, 0.4); run(calm() ? 1 : 3200, (t) => paint(tone!, t), () => { hiss(0); say.textContent = "Done. The real plan is finer than this sketch: the next page works it out."; });
  }
  function keep(): void {
    const k = document.createElement("canvas"), q = k.getContext("2d")!, W = 1080; k.width = W; k.height = 1200; q.fillStyle = "#ffb52e"; q.fillRect(0, 0, W, 1200); q.save(); q.beginPath(); q.arc(W / 2, 540, 480, 0, 7); q.fillStyle = "#c2a77d"; q.fill(); q.clip(); q.drawImage(c, 60, 60, 960, 960); q.restore();
    q.fillStyle = "#1e1238"; q.font = "880 64px Archivo"; q.textAlign = "center"; q.fillText("Me, in wood", W / 2, 1106); q.font = "650 30px Hanken"; q.fillText("A preview from heatbrush.prashantthakur.dev", W / 2, 1158);
    k.toBlob(async (b) => { if (!b) return; const f = new File([b], "me-in-wood.png", { type: "image/png" }); if (navigator.canShare?.({ files: [f] }) && matchMedia("(pointer: coarse)").matches) { try { await navigator.share({ files: [f] }); return; } catch { /* closed: save it instead */ } } save(new Uint8Array(await b.arrayBuffer()), f.name, f.type); });
  }
  function buttons(): void {
    acts.replaceChildren(...(mode === "live" ? [button("Hold still", true, freeze), button("Turn it off", false, () => { off(); mode = "face"; was = ""; buttons(); say.textContent = "The camera is off."; wake(); })]
      : mode === "still" ? [button("Make a print file", true, () => { if (still) hand(still, "Me", "photo"); }), button("Save the picture", false, keep), button("Again", false, () => void start())]
      : [button("Turn on the mirror", true, () => void start()), button("Use a photo", false, () => pick.click())]));
  }
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) { if (c.width < 10 || c.width === 300) fit(c); wake(); } else if (mode === "live") { off(); mode = "face"; was = ""; buttons(); say.textContent = "The camera turned off when you scrolled away."; } }, { threshold: 0.05 }).observe(c);
  let w = innerWidth; addEventListener("resize", () => { if (w === innerWidth) return; w = innerWidth; fit(c); was = ""; if (mode === "still" && tone) paint(tone); });
  addEventListener("pagehide", off); buttons();
}
