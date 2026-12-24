import "./site";
import "./home.css";
import { $, again, calm, save, textPicture } from "../app/dom";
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
import { COINS, drawCoin, win } from "./coins";
import { startMirror } from "./mirror";
import { startGleam } from "./gleam";
import { startTurn } from "./turn";
import { startWalk } from "./walk";
import { hiss } from "./sound";
import { glide } from "./scroll";
import { place } from "./places";
import type { Head, Pose, Stage, World } from "./stage";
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
let grain: Float32Array | undefined;
const newBoard = () => new Board(face, mask, publishedProfile, (grain ??= woodGrain(mask)));
const boards: Record<string, Board> = {};
const board = (k: string) => (boards[k] ??= newBoard());

let portrait: WrittenStrokes | undefined;
const load = again(() => fetch(portraitUrl)).then((r) => r.arrayBuffer()).then((b) => {
  const u = new Uint16Array(b), data = new Float32Array(u.length);
  u.forEach((v, i) => { data[i] = v / 100 - (i % 5 < 4 ? 35 : 0); });
  portrait = { data, count: u.length / 5, temp: 300, topZ: 3, seconds: 0, lines: new Uint32Array() };
}).catch(() => { /* the scene runs without the portrait */ });

interface Act { pose: () => Pose; /** Called for every frame while this chapter is on stage; true when the picture changed */ frame: (now: number, dt: number, part: number) => boolean; head: () => { i: number; h: Head; reach: number; dock: number }; enter: () => void; /** How fast the rows behind drift */ drift?: () => number }
// Every chapter has its own air and light. The room is dim, so the hot tip is the brightest thing in it.
const WORLDS: Record<string, World> = {
  hero: { top: "#0c3a40", low: "#06191f", glow: "#2b7f78", at: [0.6, 0.3], r: 0.75, rows: "#7fe0cf", key: "#ffd9a6", keyed: 0.95, air: "#8fc4d8", aired: 0.5, fire: 1.5 },
  slow: { top: "#4a0f12", low: "#170508", glow: "#a32a16", at: [0.68, 0.5], r: 0.7, rows: "#ff7a3c", key: "#ffd2a0", keyed: 1.5, air: "#ffb39a", aired: 0.7, fire: 1.5 },
  swap: { top: "#ffbf3f", low: "#f08a1c", glow: "#ffe08a", at: [0.7, 0.4], r: 0.85, rows: "#fff0b8", key: "#fff3dc", keyed: 2.1, air: "#ffe9c4", aired: 1.5 },
  part: { top: "#12236e", low: "#0a0f35", glow: "#2f5df0", at: [0.6, 0.46], r: 0.72, rows: "#7fa2ff", key: "#fff0dc", keyed: 2.4, air: "#a9bcff", aired: 0.9 },
  heat: { top: "#0a4a3c", low: "#04211e", glow: "#1d8a66", at: [0.62, 0.46], r: 0.8, rows: "#7fe8b4", key: "#ffe6c4", keyed: 1.9, air: "#c8f0dc", aired: 1.1 },
  path: { top: "#2a1150", low: "#ff7b3d", glow: "#ff9a4a", at: [0.66, 0.3], r: 0.42, sun: 1, rows: "#ffd08a", key: "#ffb27a", keyed: 1.8, air: "#c9a0ff", aired: 0.8 },
  pictures: { top: "#ffe9cf", low: "#ffc9a0", glow: "#fff8ea", at: [0.62, 0.4], r: 0.8, rows: "#ff9a6a", key: "#fff", keyed: 1.8, air: "#fff", aired: 1.6 },
  you: { top: "#3a1046", low: "#14061d", glow: "#9a2f6d", at: [0.6, 0.3], r: 0.75, rows: "#ff9ad0", key: "#ffd0a0", keyed: 0.95, air: "#c79aff", aired: 0.5, fire: 1.5 },
};
const up: Head = { x: 0, y: 0, up: 26, hot: 0 };
/** Phones: where the text of each chapter starts, so the plate can fill the room above it. */
const textTop: Record<string, number> = {};
const HEAD = 70;
const pose = (key: string, wide: Partial<Pose>, narrow: Partial<Pose> = {}): Pose => {
  const p: Pose = { at: [0.73, 0.53], size: 0.62, lean: 40, turn: -16, dock: 0, grown: 1, flip: 0, room: 0, ridge: 0, field: 0, aim: [0, 0, 0], ...wide };
  if (!phone()) return p;
  Object.assign(p, { at: [0.5, 0.31], size: 0.86 }, narrow);
  const room = (textTop[key] ?? 0) - HEAD;
  // No room above the text (the text starts at the top, or the page is still loading): keep the usual place.
  if (narrow.at || room < 120) return p;
  const lean = (p.lean * Math.PI) / 180, turn = (Math.abs(p.turn) * Math.PI) / 180, tall = (Math.cos(turn) + Math.sin(turn)) * Math.cos(lean) + 0.06;
  p.at = [0.5, (HEAD + room / 2) / innerHeight]; p.size = Math.min(p.size * innerWidth, (room - 16) / tall) / Math.min(innerWidth, innerHeight * 0.92);
  return p;
};

// Hero: the machine burns the portrait. Press on the wood and you take over.
const hero = (() => {
  const LONG = 46000; let near = 0, arrive = calm() ? 1 : 0; let play: Playback | undefined, t = calm() ? 1 : 0.6, mine = false, spot: Head = { ...up }, drew = -1;
  const act: Act & { take: () => Board; again: () => void; mine: () => boolean; spot: (h: Head) => void } = {
    pose: () => {
      const k = smooth(near * 1.15), e = 1 - (1 - arrive) ** 4;
      const p = pose("hero", { at: [mix(0.72, 0.73, k), mix(0.64, 0.52, k)], size: mix(0.33, 0.62, k), lean: mix(62, 40, k), turn: mix(-15, -14, k), room: 1 - smooth((near - 0.45) * 2.2), dock: 1 - smooth((near - 0.3) * 2.4) }, { size: 0.5, lean: mix(52, 40, k), turn: mix(-18, -12, k), room: 1 - smooth((near - 0.45) * 2.2), dock: 1 - smooth((near - 0.3) * 2.4) });
      if (e < 1) { p.size *= mix(1.07, 1, e); p.turn = mix(p.turn - 7, p.turn, e); }
      return p;
    },
    enter: () => { if (portrait && !play) play = new Playback(board("hero"), portrait); drew = -1; },
    frame: (_, dt, part) => {
      near = calm() ? 0 : part; if (arrive < 1) arrive = Math.min(1, arrive + dt / 2600);
      if (!play) { if (portrait) act.enter(); return false; }
      if (mine) return false;
      if (t < 1) t = Math.min(1, t + dt / LONG);
      if (drew === t) return false;
      const at = play.seek(t); board("hero"); play.paint(); drew = t;
      spot = t < 1 ? { x: at.x, y: at.y, up: 0, hot: 1 } : { ...spot, up: mix(spot.up, 20, 0.08), hot: 0.4 };
      return true;
    },
    head: () => ({ i: 3, h: spot, reach: 1, dock: 1 }),
    take: () => { mine = true; arrive = 1; $("again").hidden = false; return board("hero"); },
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
    $("v-say").textContent = s > 0.85 ? "Nearly black, by our prediction. 1 is as slow as the brush may go." : s > 0.45 ? "A deep brown, for hair and shadows." : s > 0.15 ? "Light brown, for skin and sky." : s > 0.03 ? "A faint tan." : "Too fast to leave much of a mark.";
    input.setAttribute("aria-valuetext", `${v.toFixed(1)} millimetres per second`);
  };
  input.addEventListener("input", () => { redo = true; say(); if (input.value === input.min) win("snail"); if (input.value === input.max) win("hare"); });
  const y = () => 30 - band * BAND - row * 0.4;
  return {
    pose: () => pose("slow", { lean: 34, turn: 14, size: 0.6, at: [0.64, 0.4], field: 1 }, { field: 1 }), drift: () => (calm() ? 0 : 0.03 + (speed() / 40) * 1.5),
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
  const SAY = ["Head 1 prints the plate from one spool of wood filament.", "It parks itself and cools down. It stays away from the picture.", "Head 4 has no filament in it. It heats to 300 °C and gets wiped, away from your print.", "Then it draws, slow and fast, and parks again. One swap for the whole picture."];
  const ENDS = [0.38, 0.52, 0.66, 1], stops = [...document.querySelectorAll<HTMLElement>("#stops li")];
  let play: Playback | undefined, p = 0, said = -1, drew = -1, h: Head = { ...up }, i = 0, reach = 1;
  return {
    pose: () => ({ ...pose("swap", { lean: 56, turn: -12, size: 0.5, at: [0.7, 0.62], dock: 1, field: 0.5 }, { size: 0.5, lean: 56, at: [0.5, 0.36], dock: 1, field: 0.4 }), grown: smooth(p / 0.36) * 0.98 + 0.02 }),
    enter: () => { if (portrait && !play) play = new Playback(board("swap"), portrait); drew = -1; },
    frame: (now, _, part) => {
      p = calm() ? 1 : part;
      const n = ENDS.findIndex((e) => p <= e + 1e-6), k = Math.max(0, n);
      stops.forEach((s, q) => { s.style.setProperty("--done", String(Math.min(1, Math.max(0, (p - (ENDS[q - 1] ?? 0)) / (ENDS[q] - (ENDS[q - 1] ?? 0)))))); });
      if (k === 3 && p > 0.96) win("spool");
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

// The empty head, up close. Scrolling turns it and points at one part after another.
const closeUp = (() => {
  const SPOTS: [number, number, number][] = [[0, 42, 0], [6.6, 30, 5], [4.6, 7.4, 3], [0.6, 0.4, 0.4]], calls = [...document.querySelectorAll<HTMLElement>("#calls li")];
  let p = 0, said = -1;
  return {
    pose: () => pose("part", { lean: 80 - 12 * smooth(p * 1.4 - 0.3), turn: calm() ? -24 : mix(-46, 30, p), size: mix(1.12, 1.3, smooth(p * 1.3 - 0.3)), at: [0.6, 0.5], grown: 0, field: 1, aim: [0, mix(21, 17, smooth(p)), 0] }, { lean: 80, turn: mix(-46, 30, p), size: 1.05, grown: 0, field: 1, aim: [0, 21, 0] }), drift: () => (calm() ? 0 : 0.08),
    enter: () => { said = -1; },
    frame: (_, __, k) => {
      document.getElementById("calls")!.classList.toggle("there", calm() || k > 0.012);
      p = calm() ? 0.5 : k; if (!stage || stage instanceof FlatStage) { document.getElementById("calls")!.classList.add("plain"); return false; }
      const n = Math.min(3, Math.floor(p * 4.2)); if (n !== said) { said = n; calls.forEach((c, i) => c.classList.toggle("lit", i === n)); }
      // The words stand in even rows. A line runs from each part of the head to its words.
      const X = innerWidth * 0.76, Y0 = Math.max(118, innerHeight * 0.17), step = (innerHeight * 0.8 - Y0) / 3;
      calls.forEach((c, i) => { const q = (stage as Stage).toScreen(...SPOTS[i]), dx = X - q.x, dy = Y0 + step * i - q.y; for (const [k, v] of [["--px", q.x], ["--py", q.y], ["--lx", dx], ["--ly", dy], ["--len", Math.hypot(dx, dy) - 30]] as const) c.style.setProperty(k, `${v.toFixed(1)}px`); c.style.setProperty("--ang", `${Math.atan2(dy, dx).toFixed(4)}rad`); });
      return false;
    },
    head: () => ({ i: 3, h: { x: 0, y: 0, up: 0, hot: 0.35 + 0.65 * smooth(p * 3 - 1.4) }, reach: 1, dock: 0 }),
  } satisfies Act;
})();

// Heat adds up: the same dog planned two ways, with a split you can move.
const heat = (() => {
  const split = $<HTMLInputElement>("split"), errors = $<HTMLInputElement>("errors"); let pics: HTMLImageElement[] | undefined, changed = true;
  let low = false, high = false;
  for (const e of [split, errors]) e.addEventListener("input", () => { changed = true; const v = Number(split.value); low ||= v < 6; high ||= v > 94; if (low && high) win("dog"); });
  return {
    pose: () => pose("heat", { lean: 22, turn: 8, size: 0.66, at: [0.63, 0.42], field: 0.6 }, { field: 0.5 }), drift: () => (calm() ? 0 : 0.05),
    enter: () => { changed = true; if (!pics) void Promise.all([plainUrl, plannedUrl, plainErrorUrl, plannedErrorUrl].map(img)).then((p) => { pics = p; changed = true; }); },
    frame: () => {
      if (!pics || !changed) return false;
      changed = false;
      const g = face.getContext("2d")!, W = face.width, x = Math.round((Number(split.value) / 100) * W), k = errors.checked ? 2 : 0, s = pics[0].naturalWidth;
      g.clearRect(0, 0, W, W); g.fillStyle = errors.checked ? "#fffaf2" : "#c2a77d"; g.fillRect(0, 0, W, W);
      if (x > 0) g.drawImage(pics[k], 0, 0, (x / W) * s, s, 0, 0, x, W);
      if (x < W) g.drawImage(pics[k + 1], (x / W) * s, 0, s - (x / W) * s, s, x, 0, W - x, W);
      g.fillStyle = "#1e1238"; g.fillRect(x - 3, 0, 6, W);
      return true;
    },
    head: () => ({ i: 3, h: up, reach: 0, dock: 0 }),
  } satisfies Act;
})();

// The burn as a landscape: from above, then low over the rows with the brush at work.
const path = (() => {
  const zoom = $<HTMLInputElement>("zoom"), say = $("zoom-say"); let z = 0, shown = 0, touched = false, at = 0, spot: Head = { ...up }, ridge: { at: (x: number, y: number) => number } | undefined;
  zoom.addEventListener("input", () => { touched = true; });
  const tell = () => { const px = (0.011 / 70) * path.pose().size * Math.min(innerWidth, innerHeight * 0.92); say.textContent = `On your screen, 0.011 mm of this wood is ${px < 0.1 ? "less than a tenth of a pixel" : `about ${px.toFixed(1)} pixels`}.`; };
  const make = () => {
    if (ridge || !portrait || !stage || stage instanceof FlatStage) return;
    const g = makeGrid(-35, -35, 35, 35, 0.35), v = new Float32Array(g.w * g.h); addDose(g, rowsOf(portrait), 300);
    for (let i = 0; i < v.length; i++) v[i] = publishedProfile.shade(g.data[i]); ridge = stage.raise(v, g.w, phone());
  };
  const act: Act & { make: () => void } = {
    make, pose: () => { const e = smooth(z); return pose("path", { lean: mix(30, 76, e), turn: mix(-10, 28, e), size: 0.86 * Math.exp(e * Math.log(6.2)), at: [mix(0.64, 0.6, e), mix(0.46, 0.58, e)], grown: 1, ridge: 1, aim: [mix(0, spotX, e), mix(0, 3, e), mix(0, -9.6, e)] }, { lean: mix(34, 72, e), turn: mix(-8, 24, e), size: 0.9 * Math.exp(e * Math.log(7)), at: [0.5, 0.33], ridge: 1, aim: [mix(0, spotX, e), mix(0, 3, e), mix(0, -9.6, e)] }); },
    enter: () => { make(); at = nearest(9.6); if (stage instanceof FlatStage) void img(PLATES["./data/pearl.webp"]).then((i) => { face.getContext("2d")!.drawImage(i, 0, 0, face.width, face.height); drawn = true; }); },
    frame: (_, dt, p) => {
      const fresh = drawn; drawn = false;
      if (!touched) { const v = String(Math.round(smooth(calm() ? 0.3 : p) * 100)); if (v !== zoom.value) zoom.value = v; }
      const to = Number(zoom.value) / 100; z = calm() ? to : mix(z, to, 1 - Math.exp(-dt / 130)); if (Math.abs(z - shown) > 0.004 || !say.textContent) { shown = z; tell(); }
      if (portrait) {
        // The brush keeps to one stretch of rows, at its own speeds, sped up.
        let left = (dt / 1000) * 26; if (calm()) left = 0;
        while (left > 0 && portrait) { const o = at * 5, d = portrait.data, t = Math.abs(d[o + 2] - d[o]) / d[o + 4]; if (step + left < t) { step += left; left = 0; } else { left -= t - step; step = 0; at++; if (at >= portrait.count || d[at * 5 + 1] < 5) at = nearest(9.6); } }
        const o = at * 5, d = portrait.data, t = Math.abs(d[o + 2] - d[o]) / d[o + 4] || 1, k = Math.min(1, step / t); spot = { x: mix(d[o], d[o + 2], k), y: mix(d[o + 1], d[o + 3], k), up: 0, hot: 1 }; spot.up = (ridge?.at(spot.x, spot.y) ?? 0) * TALL + 0.1; spotX = mix(spotX, spot.x * 0.35, 1 - Math.exp(-dt / 900));
      }
      return fresh;
    },
    head: () => ({ i: 3, h: spot, reach: 1, dock: 0 }),
  };
  let step = 0, spotX = 2, drawn = false; return act;
})();
const TALL = 7;
function* rowsOf(s: WrittenStrokes) { for (let i = 0; i < s.count; i++) { const [x1, y1, x2, y2, speed] = s.data.subarray(i * 5, i * 5 + 5); yield { x1, y1, x2, y2, speed }; } }
const nearest = (y: number) => { let best = 0, d = 1e9; for (let i = 0; i < (portrait?.count ?? 0); i++) { const q = Math.abs(portrait!.data[i * 5 + 1] - y); if (q < d) { d = q; best = i; } } return best; };

// Now you: a name is planned, burned and checked for real. Or draw by hand.
const you = (() => {
  let play: Playback | undefined, t = 1, dirty = true, spot: Head = { ...up }, plate: PlateInfo | undefined, result: BurnResult | undefined, label = "";
  const say = (s: string) => { $("name-say").textContent = s; };
  $("name-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const name = $<HTMLInputElement>("name").value.trim();
    if (!name) { say("Write a name first."); $("name").focus(); return; }
    say("Planning the strokes…"); $("name-done").hidden = $("name-first").hidden = true;
    try {
      plate ??= await samplePlate();
      const picture = await textPicture(name), size = Math.min(60, (60 * picture.width) / picture.height);
      result = await ask("burn", { pictures: [picture], look: { size, mode: "line" }, brush: {} });
      if (!result.safety.safe) throw new Error("This one failed a safety check. Try another name.");
      const s = result.strokes, data = s.data.map((v, i) => (i % 5 === 4 ? v : i % 5 % 2 ? v - plate!.y : v - plate!.x));
      play = new Playback(board("you"), { ...s, data }); t = 0; label = name; win("head");
      say(`About ${Math.round(result.safety.brushSeconds / 60)} minutes of brushing, by our estimate. All ${result.safety.findings.length} safety checks passed.`);
      $("name-done").hidden = $("name-first").hidden = false; $<HTMLAnchorElement>("name-open").href = `./burn?name=${encodeURIComponent(name)}&size=full`;
    } catch (err) { say((err as Error).message); }
  });
  $("name-save").addEventListener("click", () => { if (result) save(result.output, `${label.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "name"}-heatbrush.gcode`); });
  return {
    pose: () => pose("you", { lean: 60, turn: 13, size: 0.36, at: [0.7, 0.64], room: 1, dock: 1 }, { room: 1, dock: 1, size: 0.6, lean: 46 }),
    enter: () => { dirty = true; },
    frame: (_, dt) => {
      if (play && t < 1) { t = calm() ? 1 : Math.min(1, t + dt / 7000); const at = play.seek(t); spot = { x: at.x, y: at.y, up: 0, hot: 1 }; dirty = true; if (t === 1) spot = { ...spot, up: 22, hot: 0.4 }; }
      if (!dirty) return false; dirty = false; board("you").paint(); return true;
    },
    head: () => ({ i: 3, h: spot, reach: 1, dock: 1 }),
    take: () => { if (t < 1) { t = 1; play = undefined; } return board("you"); },
    spot: (h: Head) => { spot = h; }, touch: () => { dirty = true; },
  } satisfies Act & Record<string, unknown>;
})();

// ---------- which chapter is on stage ----------
const pictures: Act = { pose: () => pose("pictures", { grown: 0, field: 0.8 }, { grown: 0, field: 0.8 }), drift: () => (calm() ? 0 : 0.06), enter: () => {}, frame: () => false, head: () => ({ i: 3, h: up, reach: 0, dock: 0 }) };
const ACTS: Record<string, Act | undefined> = { hero, slow, swap, part: closeUp, heat, path, pictures, you };
const chapters = [...document.querySelectorAll<HTMLElement>(".ch")].map((el) => ({ el, act: ACTS[el.dataset.ch!], key: el.dataset.ch!, pin: el.querySelector<HTMLElement>(".pin"), pad: 0, spot: place(el) }));
const measure = () => { for (const c of chapters) { c.pad = c.pin ? parseFloat(getComputedStyle(c.el).paddingBottom) : 0; if (c.pin) textTop[c.key] = c.pin.querySelector<HTMLElement>(".say")!.offsetTop; } sig = ""; sizeKey = ""; };
let stage: Stage | FlatStage | undefined, current: Act | undefined, last = 0, sig = "";

function where(): { a: Act | undefined; b: Act | undefined; u: number; part: number } {
  const vh = innerHeight, y = scrollY;
  for (let i = 0; i < chapters.length; i++) {
    const c = chapters[i], leave = vh + c.pad, top = c.spot.top - y, bottom = top + c.spot.tall;
    if (top <= 0 && bottom >= leave) return { a: c.act, b: undefined, u: 0, part: Math.min(1, -top / Math.max(1, c.spot.tall - leave)) };
    if (bottom > 0 && bottom < leave) return { a: c.act, b: chapters[i + 1]?.act, u: 1 - bottom / leave, part: 1 };
  }
  return { a: chapters[0].act, b: undefined, u: 0, part: 0 };
}
const tilt = { x: 0, y: 0, to: { x: 0, y: 0 } };
if (!calm()) window.addEventListener("pointermove", (e) => { if (e.pointerType === "mouse") tilt.to = { x: (e.clientX / innerWidth - 0.5) * 2, y: (e.clientY / innerHeight - 0.5) * 2 }; }, { passive: true });
const shift = (p: Pose, dy: number): Pose => ({ ...p, at: [p.at[0], p.at[1] + dy] });

/** Watches frames that follow each other. A computer that cannot keep up gets a simpler plate, then a flat one. */
let stale = false, sent = 0;
let drawn = 0, spent = 0, seen = 0, eased = 0;
function pace(gap: number): void {
  if (gap > 400 || !stage || stage instanceof FlatStage) return;
  spent += gap; if (++seen < 40) return;
  const each = spent / seen; spent = seen = 0;
  if (each < 40) return;
  if (eased < 2) { stage.ease(++eased); return; }
  if (each < 80) return;
  stage.dispose(); stage = new FlatStage(document.querySelector<HTMLCanvasElement>("#stage canvas")!, face); document.body.classList.remove("worlds");
}

// Text stays where it is. It opens when its chapter has the floor and closes before the next one arrives.
const ruler = $("scale"), steps = chapters.map((c) => { const l = document.createElement("a"); l.href = `#${c.key}`; l.innerHTML = `<span>${c.el.dataset.name}</span>`; ruler.append(l); return l; }), warm = document.createElement("b"); ruler.append(warm);
let told = "";
/** How near the next chapter may come before the text closes. Sooner when the plate slides under the text or rows cross it. */
const stay = (key: string, i: number): number => { const early = key === "heat" || !chapters[i + 1]?.pin; return innerWidth > 900 ? (early ? 1.3 : 1.05) : early ? 1 : 0.88; };
/** How far up a chapter has to be before its text opens. On phones the text sits low, where the new ground arrives first, except over the row of pictures. */
const open = (key: string): number => (innerWidth <= 900 && key !== "pictures" ? 0.46 : 0.36);
const foot = place(document.querySelector<HTMLElement>(".foot")!);
function rooms(): void {
  const vh = innerHeight, y = scrollY, clear = innerWidth > 900 ? -0.1 : -0.02; let now = 0;
  chapters.forEach((c, i) => { const top = c.spot.top - y, next = top + c.spot.tall, on = top <= vh * (c.pin && i && !chapters[i - 1].pin ? clear : open(c.key)) && next > vh * (c.pin ? stay(c.key, i) : 0.2); if (top < vh * 0.5) now = i; if (c.pin) c.el.classList.toggle("on", on); });
  const far = Math.min(1, scrollY / Math.max(1, foot.top - vh)), heat = `${Math.round(20 + far * 280)}°`;
  const end = foot.top - scrollY, gone = vh * 0.75 > end, ending = vh * 0.6 > end, next = `${heat} ${now} ${gone} ${ending}`;
  if (next === told) return; told = next; document.body.dataset.now = chapters[now].key; warm.textContent = heat; ruler.style.setProperty("--far", String(far)); steps.forEach((l, i) => { if (i === now) l.setAttribute("aria-current", "true"); else l.removeAttribute("aria-current"); });
  ruler.classList.toggle("pale", chapters[now].el.classList.contains("on-deep")); ruler.classList.toggle("gone", gone); document.body.classList.toggle("ending", ending);
}
// Tab into a chapter and the page goes there.
for (const c of chapters) if (c.pin) c.pin.addEventListener("focusin", (e) => { if (!c.el.classList.contains("on") && (e.target as HTMLElement).matches(":focus-visible")) scrollTo({ top: c.el.offsetTop + (chapters[chapters.indexOf(c) - 1]?.pin === null ? innerHeight * 0.22 : 2), behavior: "instant" }); });

/** Every pose is approached softly. A long jump, such as a link to another chapter, starts from the new place. */
let still: Pose | undefined, unsettled = false;
function settle(to: Pose, dt: number): Pose {
  if (!still || calm() || dt > 250) { unsettled = false; return (still = { ...to }); }
  const k = 1 - Math.exp(-dt / 95), was = still, g = (a: number, b: number) => (Math.abs(b - a) < 0.0004 ? b : mix(a, b, k));
  still = { ...to, at: [g(was.at[0], to.at[0]), g(was.at[1], to.at[1])], size: Math.exp(g(Math.log(was.size), Math.log(to.size))), lean: g(was.lean, to.lean), turn: g(was.turn, to.turn), dock: g(was.dock, to.dock), room: g(was.room, to.room), field: g(was.field, to.field), aim: [g(was.aim[0], to.aim[0]), g(was.aim[1], to.aim[1]), g(was.aim[2], to.aim[2])] };
  unsettled = Math.abs(still.at[0] - to.at[0]) + Math.abs(still.at[1] - to.at[1]) + Math.abs(still.size - to.size) > 0.004; return still;
}

function frame(now: number): void {
  requestAnimationFrame(frame);
  if (!stage || document.hidden || document.body.dataset.film) return;
  const dt = now - last; last = now;
  const { a, b, u, part } = where();
  $("stage").classList.toggle("on", !!(a || b)); rooms();
  if (!a && !b) { current = undefined; pads(undefined); return; }
  $("hint").classList.toggle("off", a !== hero || u > 0 || part > 0.08);
  const near = a && b ? (u < 0.5 ? a : b) : (a ?? b)!;
  if (near !== current) { current = near; near.enter(); sig = ""; }
  const changed = near.frame(now, Math.min(dt, 60), near === a ? part : 0);
  let p: Pose; let drift = near.drift?.() ?? 0;
  if (a && b) { const A = a.pose(), B = b.pose(), k = calm() ? Math.round(u) : smooth(u); p = { at: [mix(A.at[0], B.at[0], k), mix(A.at[1], B.at[1], k)], size: mix(A.size, B.size, k), lean: mix(A.lean, B.lean, k), turn: mix(A.turn, B.turn, k), dock: mix(A.dock, B.dock, k), grown: near.pose().grown, slip: calm() || !A.grown === !B.grown ? 0 : A.grown ? smooth(u * 2) : smooth(2 - u * 2), room: Math.min(1, mix(A.room, B.room, k)), ridge: mix(A.ridge, B.ridge, k), field: mix(A.field, B.field, k), aim: [mix(A.aim[0], B.aim[0], k), mix(A.aim[1], B.aim[1], k), mix(A.aim[2], B.aim[2], k)], flip: calm() || A.ridge || B.ridge || !A.grown || !B.grown || A.room > 0.5 ? 0 : u < 0.5 ? k * 180 : (k - 1) * 180 }; }
  else p = a ? shift(a.pose(), -u * 1.25) : shift(b!.pose(), (1 - u) * 1.25);
  // The scene leans a little towards the pointer.
  tilt.x = mix(tilt.x, tilt.to.x, 1 - Math.exp(-dt / 260)); tilt.y = mix(tilt.y, tilt.to.y, 1 - Math.exp(-dt / 260));
  if (!at) { p.turn += tilt.x * 5; p.lean = Math.max(2, p.lean + tilt.y * 3); }
  p = settle(p, dt);
  const h = near.head(), away = a && b ? smooth(Math.abs(1 - 2 * u) * 1.6 - 0.6) : 1, s = JSON.stringify([p, h, away, u], (_, v) => (typeof v === "number" ? Math.round(v * 2000) / 2000 : v));
  // Sending the picture to the graphics card is the slow part, so it goes every other frame.
  if (changed) stale = true;
  if (stale && now - sent > 30) { stage.texture.needsUpdate = true; stale = false; sent = now; }
  else if (s === sig && (p.field < 0.02 || !drift)) return;
  sig = s; pace(now - drawn); drawn = now;
  if (stage instanceof FlatStage) { p.size = Math.min(0.72, Math.max(near === path ? 0.72 : 0.56, p.size)); if (near === path) p.at = phone() ? [0.5, 0.33] : [0.62, 0.42]; }
  stage.look(p); stage.head(h.i, h.h, h.reach * away, Math.min(h.dock, p.dock)); if (stage instanceof FlatStage) stage.plain(!p.grown); else { stage.light(airOf(a ?? b!), airOf(b ?? a!), a && b ? smooth(u) : 0); stage.live(Math.min(dt, 60), drift, TALL); } stage.render();
  pads(!b && u === 0 && (near === hero || near === you) ? near : undefined);
}

// ---------- drawing on the plate ----------
const pad = $("pad"); let at: { x: number; y: number } | undefined, wasAt = at, lastAt = 0;
function pads(on: Act | undefined): void {
  if (!on || !stage) { if (!at) { pad.hidden = true; sizeKey = ""; } return; }
  if (arriving() || unsettled) sizeKey = "";
  if (pad.hidden || sizeKey !== `${innerWidth}${innerHeight}`) { sizeKey = `${innerWidth}${innerHeight}`; const c = stage.corners(), m = 14; c.left -= m; c.top -= m; c.right += m; c.bottom += m; pad.hidden = false; Object.assign(pad.style, { left: `${c.left}px`, top: `${c.top}px`, width: `${c.right - c.left}px`, height: `${c.bottom - c.top}px` }); }
}
const airOf = (x: Act) => WORLDS[Object.keys(ACTS).find((k) => ACTS[k] === x)!];
let sizeKey = ""; const born = performance.now(), arriving = () => performance.now() - born < 6000;
let dragged = 0;
const drawer = () => (current === you ? you : hero);
pad.addEventListener("pointerdown", (e) => { const q = stage?.under(e.clientX, e.clientY); if (!q) return; pad.setPointerCapture(e.pointerId); at = wasAt = q; lastAt = performance.now(); dragged = 0; $("hint").hidden = true; drawer().take(); requestAnimationFrame(burnHere); });
pad.addEventListener("pointermove", (e) => { if (at) at = stage?.under(e.clientX, e.clientY) ?? at; });
for (const n of ["pointerup", "pointercancel"]) pad.addEventListener(n, () => { if (at) { if (dragged > 25) win("hand"); hiss(0); drawer().spot({ ...(wasAt ?? at), up: 14, hot: 0.6 }); at = undefined; sig = ""; } });
/** Forty seconds on the printer for each second here, in three rows side by side, so a quick drag already leaves a clear mark. */
function burnHere(now: number): void {
  if (!at || !wasAt || !stage) return;
  // The head follows the pointer a little late, so the line has no gaps between two pointer events.
  const real = Math.min(0.1, (now - lastAt) / 1000), k = 1 - Math.exp(-real * 16), to = { x: mix(wasAt.x, at.x, k), y: mix(wasAt.y, at.y, k) };
  const dt = real * 40, b = drawer().take(), dx = to.x - wasAt.x, dy = to.y - wasAt.y, far = Math.hypot(dx, dy), n = Math.max(1, Math.ceil(far / 0.15)), nx = far > 0.01 ? -dy / far : 0, ny = far > 0.01 ? dx / far : 1; lastAt = now;
  dragged += far;
  hiss(1, Math.min(1, far / dt / 20));
  for (const row of [-0.8, 0, 0.8]) for (let i = 1; i <= n; i++) b.hold(mix(wasAt.x, to.x, i / n) + nx * row, mix(wasAt.y, to.y, i / n) + ny * row, dt / n, 300);
  wasAt = to; b.paint(); stage.texture.needsUpdate = true; drawer().spot({ ...to, up: 0, hot: 1 }); sig = "";
  requestAnimationFrame(burnHere);
}
// A drag that misses the wood does nothing. It must not select the words behind it.
document.querySelector("main")!.addEventListener("mousedown", (e) => { if (!(e.target as Element).closest("p, h1, h2, h3, a, button, input, label, li, summary, code")) { e.preventDefault(); (document.activeElement as HTMLElement | null)?.blur?.(); } });
$("again").addEventListener("click", () => { hero.again(); $("hint").hidden = false; sig = ""; });
for (const b of document.querySelectorAll<HTMLButtonElement>("#stops button")) b.addEventListener("click", () => { const el = chapters.find((c) => c.key === "swap")!.el; glide(el.offsetTop + Number(b.dataset.to) * (el.offsetHeight - innerHeight - chapters.find((c) => c.key === "swap")!.pad)); });

// ---------- the owl ----------
const BREAKS: [string, string][] = [["the brush is set to 320 °C", "Make it too hot"], ["a stroke digs 0.3 mm in", "Dig into the wood"], ["the brush pushes filament", "Push filament"], ["filament hidden behind a plus sign", "Hide a filament push"], ["a stroke runs off the plate", "Run off the plate"], ["the brush waits on the wood", "Stop and wait on the wood"], ["the brush head is left on", "Leave the heater on"], ["an unknown command slips in", "Slip in a strange command"]];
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
      win("owl"); const art = document.querySelector(".owl-art")!; art.classList.remove("no"); void (art as HTMLElement).offsetWidth; art.classList.add("no");
    } catch (e) { files = undefined; v.replaceChildren(para((e as Error).message, true)); }
  });
  $("breaks").append(b);
}
function para(t: string, strong = false): HTMLElement { const p = document.createElement("p"); if (strong) { const s = document.createElement("strong"); s.textContent = t; p.append(s); } else p.textContent = t; return p; }

// ---------- start ----------
const watch = new ResizeObserver(measure);
measure(); for (const c of chapters) if (c.pin) for (const e of c.pin.children) watch.observe(e);
/** Lets the page answer taps between two pieces of work. */
const breath = () => new Promise<void>((ok) => setTimeout(ok, 30));
async function start(): Promise<void> {
  const canvas = document.querySelector<HTMLCanvasElement>("#stage canvas")!;
  await load; grain ??= woodGrain(mask); await breath();
  let flat = false;
  try {
    if (!document.createElement("canvas").getContext("webgl2")) throw new Error("no 3D here");
    const { Stage } = await again(() => import("./stage")); await breath(); const s = new Stage(canvas, face, phone()); await breath(); await s.build(breath); s.studio(); await breath(); s.look(hero.pose()); await s.warm();
    // Dress the bench behind the still picture: coins and plates from this site.
    const faces: HTMLCanvasElement[] = []; for (const k of ["owl", "hare", "moth", "hand"]) { await breath(); const c = document.createElement("canvas"); await drawCoin(c, 256, COINS.find((q) => q.key === k)!, true); faces.push(c); }
    await breath(); await s.furnish(faces, [await img(PLATES["./data/wave.webp"])]); s.look(hero.pose()); s.resize(); await s.settle(breath); stage = s;
  } catch { stage = new FlatStage(canvas, face); flat = true; }
  last = performance.now(); if (!flat) document.body.classList.add("worlds");
  requestAnimationFrame((n) => { frame(n); document.body.classList.add("staged", "arriving"); setTimeout(() => document.body.classList.remove("arriving"), 120); });
  if (!flat) setTimeout(() => { path.make(); sig = ""; }, 700);
}
startMirror(); startWalk(PLATES); startGleam(); startTurn();
let size = `${innerWidth}`;
addEventListener("resize", () => { measure(); stage?.resize(); sig = ""; pad.hidden = true; if (size !== `${innerWidth}`) size = `${innerWidth}`; });
const soon = () => ("requestIdleCallback" in window ? requestIdleCallback(() => void start(), { timeout: 1200 }) : setTimeout(() => void start(), 200));
if (document.readyState === "complete") soon(); else addEventListener("load", soon);
Object.assign(window, { heatbrush: { chapters: chapters.map((c) => c.key), worlds: WORLDS } });
