import { again, calm, readPictureFile } from "../app/dom";
import { CONTACT, overlapGain, publishedProfile as P, rate } from "../core/heat";
import { toneMap, defaultPicture } from "../core/image";
import { darkestShade, defaultBrush } from "../core/plan";
import { startNight } from "./night";
import { fit, run } from "./rows";
import dog from "../../samples/dog.jpg?url";
import pearl from "../../samples/pearl.jpg?url";
import wave from "../../samples/wave.jpg?url";
import nightUrl from "../../samples/four-heads/night.gcode?url&no-inline";

const at = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

export function start(): void {
  layers(); shades(); overlap(); startNight();
  at<HTMLAnchorElement>("night-file").href = nightUrl;
}

function layers(): void {
  const box = at("layers"), input = at<HTMLInputElement>("layer"), N = Number(input.max);
  for (let i = 0; i < N; i++) box.append(document.createElement("i"));
  const show = () => {
    const n = Number(input.value), all = [...box.children];
    all.forEach((e, i) => e.classList.toggle("on", N - i <= n)); box.classList.toggle("done", n === N);
    at("layer-say").textContent = n === N ? "Layer 15 of 15. Flat, and nothing above it: the top face, at 3.05 mm. The brush lands here." : `Layer ${n} of ${N}, ${(0.25 + (n - 1) * 0.2).toFixed(2)} mm. Something still goes on top, so keep reading.`;
  };
  input.addEventListener("input", show); show();
}

function shades(): void {
  const c = at<HTMLCanvasElement>("shade-view"), g = c.getContext("2d")!, wipe = at<HTMLInputElement>("wipe"), chips = at("chips"), dark = darkestShade(defaultBrush);
  let photo: HTMLCanvasElement | undefined, brown: HTMLCanvasElement | undefined;
  const draw = () => {
    if (!photo || !brown) return;
    const S = c.width, k = Math.min(S / photo.width, S / photo.height), w = photo.width * k, h = photo.height * k, x = (S - w) / 2, y = (S - h) / 2, cut = x + (w * Number(wipe.value)) / 100;
    g.fillStyle = "#c2a77d"; g.fillRect(0, 0, S, S); g.imageSmoothingQuality = "high";
    g.drawImage(brown, x, y, w, h);
    g.save(); g.beginPath(); g.rect(x - 1, 0, cut - x + 1, S); g.clip(); g.fillRect(0, 0, S, S); g.drawImage(photo, x, y, w, h); g.restore();
    g.fillStyle = "#fecfa4"; g.fillRect(cut - 3, 0, 6, S);
  };
  const pick = async (url: string) => {
    const r = await again(() => fetch(url)).catch(() => undefined); if (!r?.ok) return;
    const pic = await readPictureFile(await r.blob()), a = document.createElement("canvas"); a.width = pic.width; a.height = pic.height; a.getContext("2d")!.putImageData(pic, 0, 0);
    const t = toneMap(pic, { ...defaultPicture, size: Math.min(60, (60 * pic.width) / pic.height) }), b = document.createElement("canvas"), img = new ImageData(t.w, t.h); b.width = t.w; b.height = t.h;
    t.data.forEach((v, n) => { const [r, q, s] = P.colour(v * dark), o = ((t.h - 1 - Math.floor(n / t.w)) * t.w + (n % t.w)) * 4; img.data.set([r, q, s, 255], o); });
    b.getContext("2d")!.putImageData(img, 0, 0); photo = a; brown = b; draw();
  };
  for (const [name, url] of [["Dog", dog], ["Portrait", pearl], ["Wave", wave]]) {
    const b = document.createElement("button"); b.type = "button"; b.textContent = name; b.setAttribute("aria-pressed", String(url === dog));
    b.addEventListener("click", () => { for (const o of chips.children) o.setAttribute("aria-pressed", String(o === b)); void pick(url); }); chips.append(b);
  }
  wipe.addEventListener("input", draw);
  new IntersectionObserver(([e], o) => { if (e.isIntersecting) { o.disconnect(); void pick(dog); } }, { rootMargin: "300px" }).observe(c);
}

/** Nine rows, 0.4 mm apart, seen from the side. The same heat sums the planner uses. */
function overlap(): void {
  const PITCH = 0.4, N = 9, R = CONTACT / 2, HOT = rate(300), FAST = 40, SLOW = 1.5, SPAN = 2.4, STEPS = 240;
  const c = at<HTMLCanvasElement>("overlap"), box = at("rows9"), say = at("overlap-say");
  const y = (i: number) => (i - (N - 1) / 2) * PITCH, share = (d: number) => (Math.abs(d) < R ? Math.sqrt(1 - (d / R) ** 2) : 0);
  const wanted = (q: number) => (Math.abs(q) < 0.4 ? 0.5 : 0.1), top = 0.72;
  const speeds = Array.from({ length: N }, () => 12), sliders: HTMLInputElement[] = [];
  const toSlider = (v: number) => 100 - (Math.log(v / SLOW) / Math.log(FAST / SLOW)) * 100, toSpeed = (s: number) => SLOW * Math.exp(((100 - s) / 100) * Math.log(FAST / SLOW));
  const got = (q: number) => P.shade(speeds.reduce((s, v, i) => s + (HOT * share(q - y(i))) / v, 0));
  const off = () => { let s = 0; for (let k = 0; k <= STEPS; k++) { const q = (k / STEPS) * 3.6 - 1.8; s += Math.abs(got(q) - wanted(q)); } return s / STEPS; };
  const clamp = (v: number) => Math.min(FAST, Math.max(SLOW, v));
  const alone = () => speeds.map((_, i) => clamp((HOT * overlapGain(PITCH)) / P.dose(wanted(y(i)))));
  const miss = (s: number[]) => { let t = 0; for (let q = -1.8; q < 1.81; q += 0.03) t += (P.shade(s.reduce((u, v, i) => u + (HOT * share(q - y(i))) / v, 0)) - wanted(q)) ** 2; return t; };
  const together = () => {
    // Nudge one speed at a time and keep what helps, with smaller and smaller nudges.
    let s = alone(), best = miss(s), by = 1.6;
    for (let round = 0; round < 40; round++) {
      let better = false;
      for (let i = 0; i < N; i++) for (const f of [by, 1 / by]) { const next = [...s]; next[i] = clamp(next[i] * f); const m = miss(next); if (m < best - 1e-9) { best = m; s = next; better = true; } }
      if (!better) by = Math.sqrt(by);
    }
    return s;
  };
  const best = together(), least = miss(best);
  const draw = () => {
    const g = c.getContext("2d")!, W = c.width, H = c.height, k = W / c.clientWidth, base = H - 62 * k, X = (q: number) => ((q + SPAN) / (2 * SPAN)) * W, Y = (s: number) => base - (s / top) * (base - 16 * k);
    g.clearRect(0, 0, W, H);
    // What it would burn, seen from above, and as a filled shape.
    for (let p = 0; p < W; p += 2) { const q = (p / W) * 2 * SPAN - SPAN, s = got(q); g.fillStyle = `rgb(${P.colour(s).map(Math.round).join()})`; g.fillRect(p, base + 8 * k, 3, 46 * k); g.fillRect(p, Y(s), 3, base - Y(s)); }
    g.strokeStyle = "#1e1238"; g.lineWidth = 3 * k; g.setLineDash([10 * k, 7 * k]); g.beginPath();
    for (let p = 0; p <= W; p += 2) { const v = Y(wanted((p / W) * 2 * SPAN - SPAN)); if (p) g.lineTo(p, v); else g.moveTo(p, v); } g.stroke(); g.setLineDash([]);
    g.fillStyle = "#1e1238"; g.font = `650 ${16 * k}px Hanken`; g.textAlign = "center"; g.fillText("wanted", X(0), Y(0.5) - 12 * k);
    const near = miss(speeds) < least * 1.12, pale = got(0) < 0.42, soft = got(0.75) > 0.13;
    say.textContent = `Average miss: ${(off() * 100).toFixed(1)} in 100. ${near ? "About as close as this nozzle can get." : pale ? `The line is too pale${soft ? " and soft at its edges" : ""}.` : soft ? "The line spills over its edges." : "Getting there."}`;
  };
  const put = () => { sliders.forEach((s, i) => { s.value = String(toSlider(speeds[i])); s.setAttribute("aria-valuetext", `${speeds[i].toFixed(1)} millimetres per second`); }); draw(); };
  for (let i = 0; i < N; i++) {
    const s = document.createElement("input"); s.type = "range"; s.min = "0"; s.max = "100"; s.setAttribute("aria-label", `Row ${i + 1}, slower is up`); s.setAttribute("aria-orientation", "vertical");
    s.addEventListener("input", () => { stop(); speeds[i] = toSpeed(Number(s.value)); s.setAttribute("aria-valuetext", `${speeds[i].toFixed(1)} millimetres per second`); draw(); });
    sliders.push(s); box.append(s);
  }
  let stop = () => {};
  const go = (to: number[]) => { stop(); const from = [...speeds]; stop = run(calm() ? 1 : 700, (t) => { const e = t * t * (3 - 2 * t); to.forEach((v, i) => { speeds[i] = Math.exp(Math.log(from[i]) + (Math.log(v) - Math.log(from[i])) * e); }); put(); }); };
  at("together").addEventListener("click", () => go(best)); at("alone").addEventListener("click", () => go(alone()));
  const size = () => { fit(c); put(); };
  Object.assign(speeds, alone()); size(); void document.fonts.ready.then(draw);
  let w = innerWidth; addEventListener("resize", () => { if (innerWidth !== w) { w = innerWidth; size(); } });
}
