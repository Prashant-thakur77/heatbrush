import "./site";
import "./home.css";
import { $, calm, save, textPicture } from "../app/dom";
import { ask } from "../app/ask";
import { Board, Playback } from "../app/board";
import { woodGrain } from "../core/grain";
import { getText, samplePlate } from "../app/state";
import { makeGrid } from "../core/grid";
import { CONTACT, publishedProfile } from "../core/heat";
import { addDose } from "../core/render";
import type { WrittenStrokes } from "../core/readback";
import type { BurnResult, PlateInfo } from "../app/worker";
import { FlatStage } from "./flat";
import type { Head, Pose, Stage } from "./stage";
import portraitUrl from "./data/portrait.bin?url";
import goodUrl from "../../samples/ready/quick-portrait.gcode?url";
import slicedUrl from "../../tests/fixtures/plaque-70.gcode?url";
import plainUrl from "./data/dog-plain.webp?url";
import plannedUrl from "./data/dog-planned.webp?url";
import plainErrorUrl from "./data/dog-plain-error.webp?url";
import plannedErrorUrl from "./data/dog-planned-error.webp?url";

const PLATES = import.meta.glob<string>("./data/{pearl,dog,wave,hare,mona,vangogh,lincoln,earth}.webp", { query: "?url", import: "default", eager: true });
const phone = () => innerWidth <= 900;
const smooth = (t: number) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const img = async (src: string) => { const i = new Image(); i.src = src; await i.decode(); return i; };

// ---------- the picture on the plate ----------
const face = document.createElement("canvas"); face.width = face.height = phone() ? 704 : devicePixelRatio > 1.2 ? 1056 : 840;
const mask = makeGrid(-35, -35, 35, 35, 0.2); mask.data.fill(1);
const grain = woodGrain(mask);
const newBoard = () => new Board(face, mask, publishedProfile, grain);
const boards: Record<string, Board> = {};
const board = (k: string) => (boards[k] ??= newBoard());

let portrait: WrittenStrokes | undefined;
const load = fetch(portraitUrl).then((r) => r.arrayBuffer()).then((b) => {
  const u = new Uint16Array(b), data = new Float32Array(u.length);
  u.forEach((v, i) => { data[i] = v / 100 - (i % 5 < 4 ? 35 : 0); });
  portrait = { data, count: u.length / 5, temp: 300, topZ: 3, seconds: 0 };
});

interface Act { pose: () => Pose; /** Called for every frame while this chapter is on stage; true when the picture changed */ frame: (now: number, dt: number, part: number) => boolean; head: () => { i: number; h: Head; reach: number; dock: number }; enter: () => void }
const up: Head = { x: 0, y: 0, up: 26, hot: 0 };
/** Phones: where the text of each chapter starts, so the plate can fill the room above it. */
const textTop: Record<string, number> = {};
const HEAD = 70;
const pose = (key: string, wide: Partial<Pose>, narrow: Partial<Pose> = {}): Pose => {
  const p: Pose = { at: [0.73, 0.53], size: 0.62, lean: 40, turn: -16, dock: 0, grown: 1, flip: 0, ...wide };
  if (!phone()) return p;
  Object.assign(p, { at: [0.5, 0.31], size: 0.86 }, narrow);
  if (narrow.at || !textTop[key]) return p;
  const room = textTop[key] - HEAD, lean = (p.lean * Math.PI) / 180, turn = (Math.abs(p.turn) * Math.PI) / 180, tall = (Math.cos(turn) + Math.sin(turn)) * Math.cos(lean) + 0.06;
  p.at = [0.5, (HEAD + room / 2) / innerHeight]; p.size = Math.min(p.size * innerWidth, (room - 16) / tall) / Math.min(innerWidth, innerHeight * 0.92);
  return p;
};

// Hero: the machine burns the portrait. Press on the wood and you take over.
const hero = (() => {
  const LONG = 46000; let play: Playback | undefined, t = calm() ? 1 : 0.6, mine = false, spot: Head = { ...up }, drew = -1;
  const act: Act & { take: () => Board; again: () => void; mine: () => boolean; spot: (h: Head) => void } = {
    pose: () => pose("hero", {}),
    enter: () => { if (portrait && !play) play = new Playback(board("hero"), portrait); drew = -1; },
    frame: (_, dt) => {
      if (!play) { if (portrait) act.enter(); return false; }
      if (mine) return false;
      if (t < 1) t = Math.min(1, t + dt / LONG);
      if (drew === t) return false;
      const at = play.seek(t); board("hero"); play.paint(); drew = t;
      spot = t < 1 ? { x: at.x, y: at.y, up: 0, hot: 1 } : { ...spot, up: mix(spot.up, 20, 0.08), hot: 0.4 };
      return true;
    },
    head: () => ({ i: 3, h: spot, reach: 1, dock: 0 }),
    take: () => { mine = true; $("again").hidden = false; return board("hero"); },
    again: () => { mine = false; t = calm() ? 1 : 0; drew = -1; $("again").hidden = true; },
    mine: () => mine, spot: (h) => { spot = h; },
  };
  return act;
})();

// Slow and fast: the head burns bands across bare wood at the speed you set.
const slow = (() => {
  const input = $<HTMLInputElement>("v"), FAST = 60, HALF = 27, ROWS = 7, BAND = 4.2;
  let band = 0, row = 0, x = -HALF, fresh = true, redo = true; const spot: Head = { x, y: 0, up: 0, hot: 1 };
  const speed = () => Math.exp((Number(input.value) / 100) * Math.log(40));
  const say = () => {
    const v = speed(), s = publishedProfile.shade(addUp(v)); $("v-out").textContent = v < 10 ? v.toFixed(1) : String(Math.round(v));
    $("v-say").textContent = s > 0.85 ? "Nearly black. As slow as the brush may go is 1." : s > 0.45 ? "A deep brown, for hair and shadows." : s > 0.15 ? "Light brown, for skin and sky." : s > 0.03 ? "A faint tan." : "Too fast to leave much of a mark.";
    input.setAttribute("aria-valuetext", `${v.toFixed(1)} millimetres per second`);
  };
  input.addEventListener("input", () => { redo = true; say(); });
  const y = () => 30 - band * BAND - row * 0.4;
  return {
    pose: () => pose("slow", { lean: 26, turn: 8, size: 0.64 }),
    enter: () => { redo = true; say(); },
    frame: (_, dt) => {
      const b = board("slow");
      if (fresh) { b.clear(); fresh = false; [1, 1.5, 2.5, 5, 12].forEach((v, n) => { for (let r = 0; r < ROWS; r++) { const q = 30 - n * BAND - r * 0.4; addDose(b.dose, [{ x1: -HALF, x2: HALF, y1: q, y2: q, speed: v }], 300); } }); band = 5; }
      if (calm()) {
        // No racing nozzle: a scale of finished stripes, and a wide one below at the chosen speed.
        if (!redo) return false; redo = false; b.clear();
        [1, 1.5, 2.5, 5, 12, speed(), speed(), speed()].forEach((v, n) => { for (let r = 0; r < ROWS; r++) { const q = 30 - n * BAND - (n > 4 ? 8 - (n - 5) * (BAND - ROWS * 0.4) : 0) - r * 0.4; addDose(b.dose, [{ x1: -HALF, x2: HALF, y1: q, y2: q, speed: v }], 300); } });
        b.paint(); return true;
      }
      let left = (speed() * FAST * Math.min(dt, 50)) / 1000;
      while (left > 0) {
        const to = row % 2 ? -HALF : HALF, d = Math.min(left, Math.abs(to - x)), nx = x + Math.sign(to - x) * d;
        if (d > 0) addDose(b.dose, [{ x1: x, y1: y(), x2: nx, y2: y(), speed: speed() }], 300);
        x = nx; left -= d;
        if (x === to) { row++; if (row === ROWS) { row = 0; band++; x = -HALF; if (band > 14) { band = 0; b.clear(); } } if (d === 0) left -= 0.01; }
      }
      b.paint(); Object.assign(spot, { x, y: y() });
      return true;
    },
    head: () => ({ i: 3, h: calm() ? up : spot, reach: calm() ? 0 : 1, dock: 0 }),
  } satisfies Act;
})();
function addUp(v: number): number { return (0.39 * ((Math.PI / 4) * CONTACT)) / 0.4 / v; }

// One swap: head 1 prints the plate and parks, head 4 heats up and burns.
const swap = (() => {
  const SAY = ["Head 1 prints the plate from one spool of wood filament.", "It parks itself and cools down. Nothing drips on the picture.", "Head 4 has no filament in it. It heats to 300 °C and gets wiped, away from your print.", "Then it draws, slow and fast, and parks again. One swap for the whole picture."];
  const ENDS = [0.38, 0.52, 0.66, 1], stops = [...document.querySelectorAll<HTMLElement>("#stops li")];
  let play: Playback | undefined, p = 0, said = -1, drew = -1, h: Head = { ...up }, i = 0, reach = 1;
  return {
    pose: () => ({ ...pose("swap", { lean: 56, turn: -10, size: 0.44, at: [0.72, 0.64], dock: 1 }, { size: 0.5, lean: 56, at: [0.5, 0.36], dock: 1 }), grown: smooth(p / 0.36) * 0.98 + 0.02 }),
    enter: () => { if (portrait && !play) play = new Playback(board("swap"), portrait); drew = -1; },
    frame: (now, _, part) => {
      p = calm() ? 1 : part;
      const n = ENDS.findIndex((e) => p <= e + 1e-6), k = Math.max(0, n);
      stops.forEach((s, q) => { s.style.setProperty("--done", String(Math.min(1, Math.max(0, (p - (ENDS[q - 1] ?? 0)) / (ENDS[q] - (ENDS[q - 1] ?? 0)))))); });
      if (k !== said) { said = k; $("swap-say").textContent = SAY[k]; stops.forEach((s, q) => { if (q === k) s.setAttribute("aria-current", "step"); else s.removeAttribute("aria-current"); }); }
      const wag = (now / 420) % 2, sweep = (wag < 1 ? wag : 2 - wag) * 60 - 30, burnt = Math.max(0, (p - 0.7) / 0.3);
      if (p < 0.4) { i = 0; h = { x: sweep, y: ((now / 4000) % 1) * 60 - 30, up: 0.4, hot: 0.25 }; reach = 1 - smooth((p - 0.36) / 0.04 < 0 ? 0 : (p - 0.36) / 0.04 * 0.2); }
      else if (p < 0.52) { i = 0; h = { x: 0, y: 0, up: 1, hot: 0 }; reach = 0.96 * (1 - smooth((p - 0.4) / 0.1)); }
      else { i = 3; const at = play?.seek(burnt); h = { x: at && burnt > 0 ? at.x : 0, y: at && burnt > 0 ? at.y : 24, up: 0, hot: smooth((p - 0.52) / 0.1) }; reach = smooth((p - 0.62) / 0.08); if (burnt >= 1) { reach = 0.001; h.hot = 0; } }
      if (p < 0.52 && play && drew !== 0) play.seek(0);
      const d = Math.round(burnt * 400); if (d === drew) return false; drew = d;
      if (play) play.paint(); else board("swap").paint(); return true;
    },
    head: () => ({ i, h, reach, dock: 1 }),
  } satisfies Act;
})();

// Heat adds up: the same dog planned two ways, with a split you can move.
const heat = (() => {
  const split = $<HTMLInputElement>("split"), errors = $<HTMLInputElement>("errors"); let pics: HTMLImageElement[] | undefined, changed = true;
  for (const e of [split, errors]) e.addEventListener("input", () => { changed = true; });
  return {
    pose: () => pose("heat", { lean: 12, turn: 0, size: 0.84, at: [0.72, 0.52] }),
    enter: () => { changed = true; if (!pics) void Promise.all([plainUrl, plannedUrl, plainErrorUrl, plannedErrorUrl].map(img)).then((p) => { pics = p; changed = true; }); },
    frame: () => {
      if (!pics || !changed) return false;
      changed = false;
      const g = face.getContext("2d")!, W = face.width, x = Math.round((Number(split.value) / 100) * W), k = errors.checked ? 2 : 0, s = pics[0].naturalWidth;
      g.clearRect(0, 0, W, W); g.fillStyle = errors.checked ? "#f3f6f9" : "#c2a77d"; g.fillRect(0, 0, W, W);
      if (x > 0) g.drawImage(pics[k], 0, 0, (x / W) * s, s, 0, 0, x, W);
      if (x < W) g.drawImage(pics[k + 1], (x / W) * s, 0, s - (x / W) * s, s, x, 0, W - x, W);
      g.fillStyle = "#14335f"; g.fillRect(x - 3, 0, 6, W);
      return true;
    },
    head: () => ({ i: 3, h: up, reach: 0, dock: 0 }),
  } satisfies Act;
})();

// The list of pictures: the plate shows the one you point at.
const NAMES: [string, string, number][] = [["pearl", "Girl with a Pearl Earring", 62.7], ["dog", "A good dog", 48.3], ["wave", "The Great Wave", 26.6], ["hare", "Young Hare", 37.7], ["mona", "Mona Lisa", 47.8], ["vangogh", "Van Gogh", 55.7], ["lincoln", "Abraham Lincoln", 45.7], ["earth", "Earth from the Moon", 90.2]];
const gallery = (() => {
  let want = "pearl", now = "", ready: HTMLImageElement | undefined;
  const pick = (k: string) => { want = k; const u = PLATES[`./data/${k}.webp`]; void img(u).then((i) => { if (want === k) ready = i; }); };
  const ul = $("pictures");
  for (const [k, name, min] of NAMES) {
    const li = document.createElement("li");
    li.innerHTML = `<a href="./burn.html?picture=${k}"><img src="${PLATES[`./data/${k}.webp`]}" width="58" height="58" alt="" loading="lazy"><span>${name}</span><b>${min} min</b></a>`;
    for (const e of ["pointerenter", "focusin"]) li.addEventListener(e, () => pick(k));
    ul.append(li);
  }
  return {
    pose: () => pose("pictures", { lean: 22, turn: 10, size: 0.58, at: [0.8, 0.52] }, { at: [0.5, -0.8] }),
    enter: () => { now = ""; pick(want); },
    frame: () => { if (!ready || now === want) return false; now = want; const g = face.getContext("2d")!; g.fillStyle = "#c2a77d"; g.fillRect(0, 0, face.width, face.height); g.drawImage(ready, 0, 0, face.width, face.height); return true; },
    head: () => ({ i: 3, h: up, reach: 0, dock: 0 }),
  } satisfies Act;
})();

// Now you: a name is planned, burned and checked for real. Or draw by hand.
const you = (() => {
  let play: Playback | undefined, t = 1, dirty = true, spot: Head = { ...up }, plate: PlateInfo | undefined, result: BurnResult | undefined, label = "";
  const say = (s: string) => { $("name-say").textContent = s; };
  $("name-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const name = $<HTMLInputElement>("name").value.trim();
    if (!name) { say("Write a name first."); $("name").focus(); return; }
    say("Planning the strokes…"); $("name-done").hidden = true;
    try {
      plate ??= await samplePlate();
      const picture = await textPicture(name), size = Math.min(60, (60 * picture.width) / picture.height);
      result = await ask("burn", { picture, look: { size, mode: "line" }, brush: {} });
      if (!result.safety.safe) throw new Error("This one failed a safety check. Try another name.");
      const s = result.strokes, data = s.data.map((v, i) => (i % 5 === 4 ? v : i % 5 % 2 ? v - plate!.y : v - plate!.x));
      play = new Playback(board("you"), { ...s, data }); t = 0; label = name;
      say(`${Math.round(result.safety.brushSeconds / 60)} minutes of brushing on a real printer. All ${result.safety.findings.length} safety checks passed.`);
      $("name-done").hidden = false; $<HTMLAnchorElement>("name-open").href = `./burn.html?name=${encodeURIComponent(name)}`;
    } catch (err) { say((err as Error).message); }
  });
  $("name-save").addEventListener("click", () => { if (result) save(result.output, `${label.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "name"}-heatbrush.gcode`); });
  return {
    pose: () => pose("you", { lean: 34, turn: -10, size: 0.68 }),
    enter: () => { dirty = true; },
    frame: (_, dt) => {
      if (play && t < 1) { t = calm() ? 1 : Math.min(1, t + dt / 7000); const at = play.seek(t); spot = { x: at.x, y: at.y, up: 0, hot: 1 }; dirty = true; if (t === 1) spot = { ...spot, up: 22, hot: 0.4 }; }
      if (!dirty) return false; dirty = false; board("you").paint(); return true;
    },
    head: () => ({ i: 3, h: spot, reach: 1, dock: 0 }),
    take: () => { if (t < 1) { t = 1; play = undefined; } return board("you"); },
    spot: (h: Head) => { spot = h; }, touch: () => { dirty = true; },
  } satisfies Act & Record<string, unknown>;
})();

// ---------- which chapter is on stage ----------
const ACTS: Record<string, Act | undefined> = { hero, slow, swap, heat, pictures: gallery, you };
const chapters = [...document.querySelectorAll<HTMLElement>(".ch")].map((el) => ({ el, act: ACTS[el.dataset.ch!], key: el.dataset.ch!, pin: el.querySelector<HTMLElement>(".pin"), pad: 0 }));
const measure = () => { for (const c of chapters) { c.pad = c.pin ? parseFloat(getComputedStyle(c.el).paddingBottom) : 0; if (c.pin) textTop[c.key] = c.pin.querySelector<HTMLElement>(".say")!.offsetTop; } sig = ""; sizeKey = ""; if (shown) drawPath(); };
let stage: Stage | FlatStage | undefined, current: Act | undefined, last = 0, sig = "";

function where(): { a: Act | undefined; b: Act | undefined; u: number; part: number } {
  const vh = innerHeight, tops = chapters.map((c) => c.el.getBoundingClientRect());
  for (let i = 0; i < chapters.length; i++) {
    const r = tops[i];
    const c = chapters[i], leave = vh + c.pad;
    if (r.top <= 0 && r.bottom >= leave) return { a: c.act, b: undefined, u: 0, part: Math.min(1, -r.top / Math.max(1, r.height - leave)) };
    if (r.bottom > 0 && r.bottom < leave) return { a: c.act, b: chapters[i + 1]?.act, u: 1 - r.bottom / leave, part: 1 };
  }
  return { a: chapters[0].act, b: undefined, u: 0, part: 0 };
}
const shift = (p: Pose, dy: number): Pose => ({ ...p, at: [p.at[0], p.at[1] + dy] });

/** Watches frames that follow each other. A computer that cannot keep up gets a simpler plate, then a flat one. */
let stale = false, sent = 0;
let drawn = 0, spent = 0, seen = 0, eased = false;
function pace(gap: number): void {
  if (gap > 400 || !stage || stage instanceof FlatStage) return;
  spent += gap; if (++seen < 40) return;
  const each = spent / seen; spent = seen = 0;
  if (each < 45) return;
  if (!eased) { eased = true; stage.ease(); return; }
  const old = document.querySelector<HTMLCanvasElement>("#stage canvas")!, fresh = old.cloneNode() as HTMLCanvasElement;
  stage.dispose(); old.replaceWith(fresh); stage = new FlatStage(fresh, face);
}

function frame(now: number): void {
  requestAnimationFrame(frame);
  if (!stage || document.hidden) return;
  const dt = now - last; last = now;
  const { a, b, u, part } = where();
  $("stage").classList.toggle("on", !!(a || b));
  if (!a && !b) { current = undefined; pads(undefined); return; }
  if (phone()) for (const c of chapters) if (c.pin && c.act) c.pin.style.opacity = c.act === a && u > 0 ? String(Math.max(0, 1 - u * 4)) : "";
  $("hint").classList.toggle("off", a !== hero || u > 0 || part > 0.5);
  const near = a && b ? (u < 0.5 ? a : b) : (a ?? b)!;
  if (near !== current) { current = near; near.enter(); sig = ""; }
  const changed = near.frame(now, Math.min(dt, 60), near === a ? part : 0);
  let p: Pose;
  if (a && b) { const A = a.pose(), B = b.pose(), k = calm() ? Math.round(u) : smooth(u); p = { at: [mix(A.at[0], B.at[0], k), mix(A.at[1], B.at[1], k)], size: mix(A.size, B.size, k), lean: mix(A.lean, B.lean, k), turn: mix(A.turn, B.turn, k), dock: mix(A.dock, B.dock, k), grown: near.pose().grown, flip: calm() ? 0 : u < 0.5 ? k * 180 : (k - 1) * 180 }; }
  else p = a ? shift(a.pose(), -u * 1.25) : shift(b!.pose(), (1 - u) * 1.25);
  const h = near.head(), away = a && b ? smooth(Math.abs(1 - 2 * u) * 1.6 - 0.6) : 1, s = JSON.stringify([p, h, away]);
  // Sending the picture to the graphics card is the slow part, so it goes every other frame.
  if (changed) stale = true;
  if (stale && now - sent > 30) { stage.texture.needsUpdate = true; stale = false; sent = now; }
  else if (s === sig) return;
  sig = s; pace(now - drawn); drawn = now;
  stage.look(p); stage.head(h.i, h.h, h.reach * away, h.dock * (a && b ? away : 1)); stage.render();
  pads(!b && u === 0 && (near === hero || near === you) ? near : undefined);
}

// ---------- drawing on the plate ----------
const pad = $("pad"); let at: { x: number; y: number } | undefined, wasAt = at, lastAt = 0;
function pads(on: Act | undefined): void {
  if (!on || !stage) { if (!at) pad.hidden = true; return; }
  if (pad.hidden || sizeKey !== `${innerWidth}${innerHeight}`) { sizeKey = `${innerWidth}${innerHeight}`; const c = stage.corners(); pad.hidden = false; Object.assign(pad.style, { left: `${c.left}px`, top: `${c.top}px`, width: `${c.right - c.left}px`, height: `${c.bottom - c.top}px` }); }
}
let sizeKey = "";
const drawer = () => (current === you ? you : hero);
pad.addEventListener("pointerdown", (e) => { const q = stage?.under(e.clientX, e.clientY); if (!q) return; pad.setPointerCapture(e.pointerId); at = wasAt = q; lastAt = performance.now(); $("hint").hidden = true; drawer().take(); requestAnimationFrame(burnHere); });
pad.addEventListener("pointermove", (e) => { if (at) at = stage?.under(e.clientX, e.clientY) ?? at; });
for (const n of ["pointerup", "pointercancel"]) pad.addEventListener(n, () => { if (at) { drawer().spot({ ...at, up: 14, hot: 0.6 }); at = undefined; sig = ""; } });
/** Ten seconds on the printer for each second here. */
function burnHere(now: number): void {
  if (!at || !wasAt || !stage) return;
  const dt = Math.min(0.1, (now - lastAt) / 1000) * 10, b = drawer().take(), n = Math.max(1, Math.ceil(Math.hypot(at.x - wasAt.x, at.y - wasAt.y) / 0.15)); lastAt = now;
  for (let i = 1; i <= n; i++) b.hold(mix(wasAt.x, at.x, i / n), mix(wasAt.y, at.y, i / n), dt / n, 300);
  wasAt = at; b.paint(); stage.texture.needsUpdate = true; drawer().spot({ ...at, up: 0, hot: 1 }); sig = "";
  requestAnimationFrame(burnHere);
}
$("again").addEventListener("click", () => { hero.again(); $("hint").hidden = false; sig = ""; });
for (const b of document.querySelectorAll<HTMLButtonElement>("#stops button")) b.addEventListener("click", () => { const el = chapters.find((c) => c.key === "swap")!.el; scrollTo({ top: el.offsetTop + Number(b.dataset.to) * (el.offsetHeight - innerHeight - chapters.find((c) => c.key === "swap")!.pad), behavior: calm() ? "auto" : "smooth" }); });

// ---------- zoom into the strokes ----------
const path = $<HTMLCanvasElement>("path"), zoom = $<HTMLInputElement>("zoom");
let shown = false, touched = false;
function drawPath(): void {
  if (!portrait) return;
  const g = path.getContext("2d")!, k = Math.min(2, devicePixelRatio || 1), W = path.clientWidth, H = path.clientHeight;
  if (path.width !== Math.round(W * k) || path.height !== Math.round(H * k)) { path.width = Math.round(W * k); path.height = Math.round(H * k); }
  // A round lens: first the whole picture, then a few strokes.
  const z = Number(zoom.value) / 100, room = textTop.path - HEAD, R = phone() ? Math.min(W * 0.44, room / 2 - 14) : Math.min(W * 0.24, H * 0.42), cx = phone() ? W / 2 : W * 0.72, cy = phone() ? HEAD + room / 2 : H * 0.53;
  const wide = 66 * Math.exp(-z * Math.log(66 / 2.2)), s = (2 * R) / wide, e = smooth(Math.min(1, z * 1.6)), row = nearest(9.6), fx = 2 * e, fy = mix(0, portrait.data[row * 5 + 1], e);
  g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, W, H); g.save();
  g.beginPath(); g.arc(cx, cy, R, 0, 7); g.fillStyle = "#c2a77d"; g.fill(); g.clip();
  const X = (x: number) => cx + (x - fx) * s, Y = (y: number) => cy - (y - fy) * s;
  g.lineCap = "round"; g.lineWidth = Math.max(0.8, mix(0.3, 0.13, e) * s);
  // One line per shade, not one per stroke: there are thousands of strokes.
  const inks: Path2D[] = [];
  for (let i = 0; i < portrait.count; i++) {
    const o = i * 5, d = portrait.data, a = Y(d[o + 1]);
    if (a < cy - R - 30 || a > cy + R + 30 || Math.max(X(d[o]), X(d[o + 2])) < cx - R || Math.min(X(d[o]), X(d[o + 2])) > cx + R) continue;
    const ink = (inks[Math.min(40, Math.round(d[o + 4]))] ??= new Path2D()); ink.moveTo(X(d[o]), a); ink.lineTo(X(d[o + 2]), Y(d[o + 3]));
  }
  for (let v = 40; v >= 0; v--) if (inks[v]) { g.strokeStyle = SHADE[v]; g.stroke(inks[v]); }
  if (z > 0.55) {
    g.globalAlpha = Math.min(1, (z - 0.55) * 5); g.font = "650 16px Hanken"; g.fillStyle = g.strokeStyle = "#14335f"; g.lineWidth = 2.5; g.lineCap = "butt";
    const x = cx + R * 0.3, w = R * 0.62, h = Math.max(1, 0.011 * s);
    g.beginPath(); g.moveTo(x - 7, cy); g.lineTo(x + 7, cy); g.moveTo(x, cy); g.lineTo(x, cy - 0.4 * s); g.moveTo(x - 7, cy - 0.4 * s); g.lineTo(x + 7, cy - 0.4 * s); g.stroke(); g.fillText("0.4 mm", x + 14, cy - 0.2 * s + 5);
    g.fillStyle = "#d9541e"; g.fillRect(cx - R * 0.72, cy - 0.2 * s - h / 2, w, h); g.fillStyle = "#7a2a0b"; g.fillText("0.011 mm, to scale", cx - R * 0.72, cy - 0.2 * s - 11);
  }
  g.restore(); g.lineWidth = 10; g.strokeStyle = "#a9bccd"; g.beginPath(); g.arc(cx, cy, R + 4, 0, 7); g.stroke();
  $("zoom-say").textContent = wide > 20 ? `The lens shows ${Math.round(wide)} mm of wood. Dark strokes are slow, pale ones fast.` : `The lens shows ${wide.toFixed(1)} mm of wood.`;
}
const SHADE = Array.from({ length: 41 }, (_, v) => `rgb(${publishedProfile.colour(Math.max(0.03, publishedProfile.shade(addUp(Math.max(1, v))))).join()})`);
const nearest = (y: number) => { let best = 0, d = 1e9; for (let i = 0; i < portrait!.count; i++) { const q = Math.abs(portrait!.data[i * 5 + 1] - y); if (q < d) { d = q; best = i; } } return best; };
zoom.addEventListener("input", () => { touched = true; drawPath(); });
new IntersectionObserver(([e]) => { shown = e.isIntersecting; if (shown) void load.then(drawPath); }).observe(path);
addEventListener("scroll", () => {
  if (!shown || touched) return;
  const r = path.closest(".ch")!.getBoundingClientRect(), p = Math.min(1, Math.max(0, -r.top / Math.max(1, r.height - innerHeight * 1.46)));
  zoom.value = String(Math.round(smooth(p) * 100)); drawPath();
}, { passive: true });

// ---------- the owl ----------
const BREAKS: [string, string][] = [["the brush is set to 320 °C", "Make it too hot"], ["a stroke digs 0.3 mm in", "Dig into the wood"], ["the brush pushes filament", "Push filament"], ["filament hidden behind a plus sign", "Hide filament behind a plus"], ["a stroke runs off the plate", "Run off the plate"], ["the brush waits on the wood", "Stop and wait on the wood"], ["the brush head is left on", "Leave the heater on"], ["an unknown command slips in", "Slip in a strange command"]];
let files: Promise<string[]> | undefined, refused = 0;
for (const [name, text] of BREAKS) {
  const b = document.createElement("button"); b.type = "button"; b.textContent = text; b.setAttribute("aria-pressed", "false");
  b.addEventListener("click", async () => {
    for (const o of $("breaks").children) o.setAttribute("aria-pressed", String(o === b));
    const v = $("verdict"); v.replaceChildren(para("Reading the whole file again…", true));
    try {
      const [good, sliced] = await (files ??= Promise.all([getText(goodUrl), getText(slicedUrl)])), r = await ask("break", { good, sliced, name }), f = r.safety.findings.find((q) => !q.ok);
      if (!f) throw new Error("The check let this one through. Please tell us.");
      const code = document.createElement("code"); const m = document.createElement("mark"); m.textContent = `${r.line}`; code.append(m, ` ${r.now}`);
      v.replaceChildren(para(`Refused. ${f.detail}`, true), code, para(`Line ${r.line} of ${good.split("\n").length}. ${++refused === 1 ? "One down." : `${refused} tries, nothing got past.`}`));
      const art = document.querySelector(".owl-art")!; art.classList.remove("no"); void (art as HTMLElement).offsetWidth; art.classList.add("no");
    } catch (e) { files = undefined; v.replaceChildren(para((e as Error).message, true)); }
  });
  $("breaks").append(b);
}
function para(t: string, strong = false): HTMLElement { const p = document.createElement("p"); if (strong) { const s = document.createElement("strong"); s.textContent = t; p.append(s); } else p.textContent = t; return p; }

// ---------- start ----------
const watch = new ResizeObserver(measure);
measure(); for (const c of chapters) if (c.pin) for (const e of c.pin.children) watch.observe(e);
async function start(): Promise<void> {
  const canvas = document.querySelector<HTMLCanvasElement>("#stage canvas")!;
  await load;
  try { if (!document.createElement("canvas").getContext("webgl2")) throw new Error("no 3D here"); const { Stage } = await import("./stage"); stage = new Stage(canvas, face, phone()); } catch { stage = new FlatStage(canvas, face); }
  last = performance.now();
  requestAnimationFrame((n) => { frame(n); document.body.classList.add("staged"); });
}
let size = `${innerWidth}`;
addEventListener("resize", () => { measure(); stage?.resize(); sig = ""; pad.hidden = true; if (shown) drawPath(); if (size !== `${innerWidth}`) size = `${innerWidth}`; });
const soon = () => ("requestIdleCallback" in window ? requestIdleCallback(() => void start(), { timeout: 1200 }) : setTimeout(() => void start(), 200));
if (document.readyState === "complete") soon(); else addEventListener("load", soon);
Object.assign(window, { heatbrush: { chapters: chapters.map((c) => c.key) } });
