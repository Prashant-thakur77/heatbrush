import "./page";
import "./play.css";
import { $, calm } from "../app/dom";
import { Board } from "../app/board";
import { woodGrain } from "../core/grain";
import { makeGrid } from "../core/grid";
import { CONTACT, publishedProfile, rate } from "../core/heat";
import { win } from "./coins";
import { hand } from "./hand-over";
import { startMirror } from "./mirror";
import { artTone, drawnTone, fit, run, type Tone } from "./rows";
import { clack, found, hiss } from "./sound";

const rgb = (s: number, k = 1) => `rgb(${publishedProfile.colour(s).map((v) => Math.round(Math.max(0, Math.min(255, v * k)))).join()})`;
/** Heat one pass leaves behind at a speed, with rows 0.4 mm apart. */
const dose = (v: number) => (rate(300) * ((Math.PI / 4) * CONTACT)) / 0.4 / v;

// ---------- match the shade ----------
{
  const c = $<HTMLCanvasElement>("shade-bar"), g = c.getContext("2d")!, N = 300, MM = 60, FASTER = 10, ROUNDS = 5;
  const speed = $<HTMLInputElement>("shade-speed"), say = $("shade-say"), total = $("shade-score");
  let path: { t: number; x: number }[] = [], up = false;
  let got = new Float32Array(N), target = 0, round = 0, sum = 0, marks: number[] = [], at: number | undefined, was = 0, last = 0, busy = false, far = 0;
  const grain = Array.from({ length: N }, (_, i) => 1 + 0.035 * Math.sin(i * 0.7) * Math.sin(i * 0.113 + 2) + 0.02 * Math.sin(i * 2.9));
  // One shade in each part of the range, in a new order every game.
  let order: number[] = [];
  const deal = () => { order = [1.4, 2.2, 3.6, 6, 10].map((v) => v * (0.85 + Math.random() * 0.3)).sort(() => Math.random() - 0.5); };
  const shown = () => publishedProfile.shade(dose(order[round]));

  function draw(hot = 0): void {
    const W = c.width, H = c.height, w = W / N, gap = H * 0.07, top = H * 0.34;
    g.clearRect(0, 0, W, H); g.save(); g.beginPath(); g.roundRect(0, 0, W, top, H * 0.07); g.clip(); for (let i = 0; i < N; i++) { g.fillStyle = rgb(target, grain[i]); g.fillRect(i * w, 0, w + 1, top); } g.restore();
    g.save(); g.beginPath(); g.roundRect(0, top + gap, W, H - top - gap, H * 0.07); g.clip(); for (let i = 0; i < N; i++) { g.fillStyle = rgb(publishedProfile.shade(got[i]), grain[(i + 90) % N]); g.fillRect(i * w, top + gap, w + 1, H); }
    if (hot && at !== undefined) { const x = (at / MM) * W, y = (top + gap + H) / 2, r = H * 0.5, f = g.createRadialGradient(x, y, 2, x, y, r); f.addColorStop(0, "#fff4cf"); f.addColorStop(0.1, "#ffb14a"); f.addColorStop(0.35, "#ff5a1e88"); f.addColorStop(1, "#ff3a0a00"); g.fillStyle = f; g.fillRect(x - r, 0, r * 2, H); }
    g.restore();
  }
  /** The end: all five shades beside what you burned. */
  let tries: { want: number; got: Float32Array; points: number }[] = [];
  function finish(part = 1): void {
    const W = c.width, H = c.height, gap = W * 0.014, w = (W - gap * 4) / 5; g.clearRect(0, 0, W, H);
    tries.forEach((t, k) => {
      const in_ = Math.max(0, Math.min(1, part * 5 - k)); if (!in_) return; const x = k * (w + gap), mid = H * 0.42;
      g.save(); g.beginPath(); g.roundRect(x, H * (1 - in_) * 0.2, w, H, H * 0.07); g.clip(); g.globalAlpha = in_;
      for (let i = 0; i < N; i += 3) { g.fillStyle = rgb(t.want, grain[i]); g.fillRect(x + (i / N) * w, 0, (w / N) * 3 + 1, mid); g.fillStyle = rgb(publishedProfile.shade(t.got[i]), grain[i]); g.fillRect(x + (i / N) * w, mid, (w / N) * 3 + 1, H); }
      g.fillStyle = "#1e1238"; g.fillRect(x, H * 0.72, w, H); g.fillStyle = "#fff4e4"; g.textAlign = "center"; g.textBaseline = "middle"; g.font = `880 ${Math.min(H * 0.22, w * 0.4)}px Archivo`; g.fillText(String(t.points), x + w / 2, H * 0.865); g.restore();
    });
  }
  const over = () => round >= ROUNDS && tries.length === ROUNDS;
  function start(): void { got = new Float32Array(N); target = shown(); far = 0; $("shade-round").textContent = `Round ${round + 1} of ${ROUNDS}${round ? ", average so far" : ""}`; draw(); }
  function heat(from: number, to: number, seconds: number): void {
    // Every spot under the tip gathers heat for as long as the tip is over it.
    const n = Math.max(1, Math.ceil(Math.abs(to - from) / 0.2)), add = (dose(1) / CONTACT) * (seconds / n);
    for (let k = 1; k <= n; k++) { const x = from + ((to - from) * k) / n, a = Math.max(0, Math.round(((x - CONTACT / 2) / MM) * N)), b = Math.min(N, Math.round(((x + CONTACT / 2) / MM) * N)); for (let i = a; i < b; i++) got[i] += add; }
    far = Math.max(far, to);
  }
  function mark(): void {
    busy = true; hiss(0);
    const a = Math.round(N * 0.08), b = Math.round(N * 0.92); let off = 0, lean = 0;
    for (let i = a; i < b; i++) { const d = publishedProfile.shade(got[i]) - target; off += Math.abs(d); lean += d; } off /= b - a; lean /= b - a;
    const points = Math.round(100 * Math.exp(-((off / 0.28) ** 1.2))); marks.push(points); tries.push({ want: target, got: got.slice(), points }); sum += points; total.textContent = String(Math.round(sum / marks.length)); clack(0.7);
    say.textContent = `This one: ${points} out of 100. ${points > 88 ? "That is the shade." : lean > 0.04 ? "Too dark. Move faster." : lean < -0.04 ? "Too light. Move slower." : "Right on average, but uneven."}`;
    if (++round < ROUNDS) setTimeout(() => { busy = false; start(); }, 1500);
    else setTimeout(() => { const s = Math.round(sum / ROUNDS); $("shade-round").textContent = "Final score"; say.textContent = s >= 75 ? `${s} out of 100. You have an eye for browns.` : `${s} out of 100. The planner has it easier: it can do the sums first.`; $("shade-end").hidden = false; document.querySelector<HTMLElement>(".by-key")!.hidden = true; run(900, finish); if (s >= 75) { win("moth"); found(); } }, 1200);
  }
  const mm = (e: PointerEvent) => { const r = c.getBoundingClientRect(); return Math.max(0, Math.min(MM, ((e.clientX - r.left) / r.width) * MM)); };
  // The tip follows the hand a moment late, along the evened-out path, so a steady drag gives a steady stroke.
  const LATE = 75;
  const where = (t: number) => {
    const n = path.findIndex((p) => p.t > t); if (n < 0) return path[path.length - 1].x; if (n === 0) return path[0].x;
    const b = path[n], a = path[n - 1], from = Math.max(a.t, b.t - 40); return t <= from ? a.x : a.x + ((b.x - a.x) * (t - from)) / (b.t - from);
  };
  const even = (now: number) => { let s = 0; for (let k = 0; k < 9; k++) s += where(now - LATE * (k / 4)); return s / 9; };
  const lift = () => { at = undefined; hiss(0); draw(); if (far > MM * 0.6) mark(); else { say.textContent = "Drag all the way across, in one go."; got = new Float32Array(N); far = 0; draw(); } };
  const tick = (now: number) => {
    if (at === undefined) return; if (up && now - LATE * 2 > path[path.length - 1].t) { lift(); return; } at = even(now); const dt = Math.min(0.1, (now - last) / 1000); last = now; heat(was, at, dt * FASTER); hiss(1, Math.min(1, Math.abs(at - was) / dt / 300)); was = at; draw(1);
    if (at >= MM - 0.4 && far > MM * 0.8) { at = undefined; draw(); mark(); return; } requestAnimationFrame(tick);
  };
  c.addEventListener("pointerdown", (e) => { if (busy || round >= ROUNDS) return; c.setPointerCapture(e.pointerId); at = was = mm(e); path = [{ t: e.timeStamp, x: at }]; up = false; last = performance.now(); requestAnimationFrame(tick); });
  c.addEventListener("pointermove", (e) => { if (at !== undefined && !busy && !up) path.push({ t: e.timeStamp, x: mm(e) }); });
  for (const n of ["pointerup", "pointercancel"]) c.addEventListener(n, () => { if (!busy) up = true; });
  const v = () => Math.exp((Number(speed.value) / 100) * Math.log(30)), tell = () => { $("shade-speed-out").textContent = `${v().toFixed(1)} mm/s`; }; speed.addEventListener("input", tell); tell();
  $("shade-go").addEventListener("click", () => {
    if (busy || round >= ROUNDS) return; busy = true; const pace = v(), d = dose(pace); got = new Float32Array(N);
    if (calm()) { got.fill(d); draw(); mark(); return; }
    const from = performance.now(), ms = Math.min(2600, Math.max(350, (MM / pace / FASTER) * 1000)); const go = (now: number) => { const t = Math.min(1, (now - from) / ms); got.fill(d, 0, Math.round(t * N)); at = t * MM; draw(1); if (t < 1) requestAnimationFrame(go); else { at = undefined; draw(); mark(); } }; requestAnimationFrame(go);
  });
  $("shade-again").addEventListener("click", () => { round = sum = 0; marks = []; busy = false; total.textContent = "0"; $("shade-end").hidden = true; document.querySelector<HTMLElement>(".by-key")!.hidden = false; tries = []; say.textContent = "A new set of shades."; deal(); start(); });
  $("shade-share").addEventListener("click", async (e) => { const text = `I matched burned wood shades by hand: ${total.textContent} out of 100. ${location.origin}/play`; try { await navigator.clipboard.writeText(text); (e.target as HTMLElement).textContent = "Copied"; } catch { say.textContent = text; } });
  const size = () => { fit(c); if (over()) finish(); else draw(); }; deal(); target = shown(); size(); start(); addEventListener("resize", size);
}

// ---------- stamps ----------
{
  const c = $<HTMLCanvasElement>("stamp-plate"), ghost = $<HTMLCanvasElement>("stamp-ghost"), size = $<HTMLInputElement>("stamp-size"), say = $("stamp-say"), inks = $("inks");
  const mask = makeGrid(-35, -35, 35, 35, 0.2); mask.data.fill(1);
  const board = new Board(c, mask, publishedProfile, woodGrain(mask)), ROWS = 96, back: Float32Array[] = [];
  let tone: Tone | undefined, wide = 1, spot = { x: 0, y: 0 }, down = false, last = 0, turn = 0;
  const mm = () => Number(size.value);
  // The stamp follows the pointer as a pale shape, so you see where it lands.
  const cast = () => { if (!tone) return; ghost.width = tone.cols; ghost.height = tone.rows; const q = ghost.getContext("2d")!, im = q.createImageData(tone.cols, tone.rows); tone.data.forEach((v, i) => { im.data.set([240, 78, 35, v * 150], i * 4); }); q.putImageData(im, 0, 0); };
  const place = () => { const k = c.clientWidth / 70; Object.assign(ghost.style, { width: `${mm() * wide * k}px`, height: `${mm() * k}px`, left: `${(spot.x + 35) * k}px`, top: `${(35 - spot.y) * k}px`, rotate: `${turn}deg` }); };
  const soft = (t: Tone, u: number, v: number) => {
    const x = Math.max(0, Math.min(t.cols - 1.001, u * t.cols - 0.5)), y = Math.max(0, Math.min(t.rows - 1.001, v * t.rows - 0.5)), i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, o = j * t.cols + i, d = t.data;
    return (d[o] * (1 - a) + d[o + 1] * a) * (1 - b) + (d[o + t.cols] * (1 - a) + d[o + t.cols + 1] * a) * b;
  };
  function press(seconds: number): void {
    if (!tone) return; const g = board.dose, h = mm(), w = h * wide, a = (turn * Math.PI) / 180, C = Math.cos(a), S = Math.sin(a), reach = Math.hypot(w, h) / 2;
    for (let j = Math.max(0, Math.floor((spot.y - reach - g.y0) / g.cell)); j < Math.min(g.h, (spot.y + reach - g.y0) / g.cell); j++) for (let i = Math.max(0, Math.floor((spot.x - reach - g.x0) / g.cell)); i < Math.min(g.w, (spot.x + reach - g.x0) / g.cell); i++) {
      const dx = g.x0 + i * g.cell - spot.x, dy = -(g.y0 + j * g.cell - spot.y), u = (dx * C + dy * S) / w + 0.5, v = (-dx * S + dy * C) / h + 0.5; if (u < 0 || v < 0 || u >= 1 || v >= 1) continue;
      const t = soft(tone, u, v); if (t > 0.05) g.data[j * g.w + i] = Math.min(1.05, g.data[j * g.w + i] + t * seconds * 0.55);
    }
    board.paint();
  }
  // A quick tap leaves a mark dark enough to burn, and a slow screen loses none of a long press.
  const TAP = 0.4;
  const tick = (now: number) => { if (!down) return; press(Math.min(0.1, (now - last) / 1000)); last = now; requestAnimationFrame(tick); };
  const begin = () => { if (down || !tone) return; down = true; back.push(board.dose.data.slice()); if (back.length > 12) back.shift(); press(TAP); clack(0.6, 0.6); hiss(0.9, 0.2); last = performance.now(); ghost.classList.add("down"); requestAnimationFrame(tick); };
  const lift = () => { if (!down) return; down = false; press(Math.min(1, (performance.now() - last) / 1000)); hiss(0); ghost.classList.remove("down"); turn = Math.round(Math.random() * 24 - 12); place(); };
  const move = (e: PointerEvent) => { const r = c.getBoundingClientRect(); spot = { x: ((e.clientX - r.left) / r.width) * 70 - 35, y: 35 - ((e.clientY - r.top) / r.height) * 70 }; place(); };
  // On a touch screen the press waits a moment, so a swipe over the plate scrolls the page and leaves no mark.
  // A slow phone may hear of the swipe late: then the mark goes away again.
  let wait = 0, from = { x: 0, y: 0 }, began = -1e9; const drop = () => { clearTimeout(wait); wait = 0; };
  const unmark = () => { if (!down || performance.now() - began > 500) return; lift(); const old = back.pop(); if (old) { board.dose.data.set(old); board.paint(); } };
  c.addEventListener("pointerdown", (e) => { move(e); if (e.pointerType !== "touch") { c.setPointerCapture(e.pointerId); begin(); return; } drop(); from = { x: e.clientX, y: e.clientY }; wait = window.setTimeout(() => requestAnimationFrame(() => { if (!wait) return; wait = 0; began = performance.now(); begin(); }), 150); });
  c.addEventListener("pointermove", (e) => { if (wait && Math.hypot(e.clientX - from.x, e.clientY - from.y) > 10) drop(); if (!down && !wait) move(e); });
  c.addEventListener("pointerup", () => { if (wait) { drop(); begin(); } lift(); }); c.addEventListener("pointercancel", () => { drop(); unmark(); lift(); }); c.addEventListener("blur", () => { drop(); lift(); });
  // A finger that rests for a moment and then swipes still scrolls. A long press stays put when the thumb wobbles.
  c.addEventListener("touchmove", (e) => { const f = e.touches[0]; if (!down) return; if (performance.now() - began > 500 || Math.hypot(f.clientX - from.x, f.clientY - from.y) < 10) e.preventDefault(); else unmark(); }, { passive: false }); c.addEventListener("contextmenu", (e) => e.preventDefault());
  c.addEventListener("keydown", (e) => { const k = ({ ArrowLeft: [-2, 0], ArrowRight: [2, 0], ArrowUp: [0, 2], ArrowDown: [0, -2] } as Record<string, number[]>)[e.key]; if (k) { e.preventDefault(); spot = { x: Math.max(-35, Math.min(35, spot.x + k[0])), y: Math.max(-35, Math.min(35, spot.y + k[1])) }; place(); } if (e.key === " ") { e.preventDefault(); begin(); } });
  c.addEventListener("keyup", (e) => { if (e.key === " ") lift(); });
  const choose = (t: Tone, w: number, b?: Element) => { tone = t; wide = w; size.min = String(Math.max(3, Math.min(10, Math.floor(16 / w)))); if (mm() * w > 60) size.value = String(Math.floor(60 / w)); cast(); place(); for (const o of inks.children) o.setAttribute("aria-pressed", String(o === b)); };
  for (const [key, name] of [["moth", "Moth"], ["owl", "Owl"], ["hare", "Hare"], ["snail", "Snail"], ["dog", "Dog"], ["hand", "Hand"], ["spool", "Spool"], ["head", "Print head"]]) {
    const b = document.createElement("button"), i = document.createElement("canvas"); b.type = "button"; b.setAttribute("aria-label", name); b.title = name; b.setAttribute("aria-pressed", "false"); i.width = i.height = 96; b.append(i); inks.append(b);
    void artTone(key, ROWS, ROWS).then((t) => { const q = i.getContext("2d")!, im = q.createImageData(ROWS, ROWS); t.data.forEach((v, n) => { im.data.set([79, 55, 31, v * 255], n * 4); }); q.putImageData(im, 0, 0); if (key === "moth") choose(t, 1, b); b.addEventListener("click", () => choose(t, 1, b)); });
  }
  $("stamp-word").addEventListener("submit", async (e) => { e.preventDefault(); const text = $<HTMLInputElement>("stamp-text").value.trim(); if (!text) { $("stamp-text").focus(); return; } await document.fonts.load("880 90px Archivo", text).catch(() => []); const q = document.createElement("canvas").getContext("2d")!; q.font = "880 100px Archivo"; const m = q.measureText(text), w = (m.width + 8) / 92; choose(drawnTone(ROWS, Math.round(ROWS * w), w, (g, W, H) => { g.fillStyle = "#000"; g.font = "880 100px Archivo"; g.textAlign = "center"; g.fillText(text, W / 2, H / 2 + 34); }), w); say.textContent = `“${text}” is on the stamp. Press it on the wood.`; });
  size.addEventListener("input", place); addEventListener("resize", place);
  $("stamp-undo").addEventListener("click", () => { const d = back.pop(); if (d) { board.dose.data.set(d); board.paint(); } else say.textContent = "Nothing to undo."; });
  $("stamp-clear").addEventListener("click", () => { back.push(board.dose.data.slice()); board.dose.data.fill(0); board.paint(); });
  $("stamp-use").addEventListener("click", () => {
    const g = board.dose, k = document.createElement("canvas"); k.width = g.w; k.height = g.h; const q = k.getContext("2d")!, im = q.createImageData(g.w, g.h); let any = false;
    for (let j = 0; j < g.h; j++) for (let i = 0; i < g.w; i++) { const s = publishedProfile.shade(g.data[j * g.w + i]), v = 255 * (1 - s); if (s > 0.05) any = true; im.data.set([v, v, v, 255], ((g.h - 1 - j) * g.w + i) * 4); }
    if (!any) { say.textContent = "Stamp something first."; return; } q.putImageData(im, 0, 0); hand(k, "My stamps", "drawing");
  });
  board.paint(); requestAnimationFrame(place);
}
startMirror();
