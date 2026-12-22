import { ask } from "./ask";
import { Board, Playback } from "./board";
import { $, calm, fileBox, minutes, readPictureFile, save, textPicture } from "./dom";
import { profile, samplePlate } from "./state";
import { sliceText } from "../core/threemf";
import { plateStl, type Shape } from "../core/plate";
import { QUICK } from "../core/job";
import { handed } from "../site/hand-over";
import type { Picture } from "../core/image";
import type { BurnResult, PlateInfo } from "./worker";

const PICTURES = import.meta.glob<string>("../../samples/*.jpg", { query: "?url", import: "default", eager: true });
const THUMBS = import.meta.glob<string>("../../samples/thumbs/*.webp", { query: "?url", import: "default", eager: true });
const SAMPLES: [string, string][] = [
  ["pearl", "Girl with a Pearl Earring"], ["dog", "A good dog"], ["wave", "The Great Wave"], ["hare", "Young Hare"],
  ["mona", "Mona Lisa"], ["vangogh", "Van Gogh"], ["lincoln", "Abraham Lincoln"], ["earth", "Earth from the Moon"],
];

type View = "burned" | "wanted" | "speeds";

const canvas = $<HTMLCanvasElement>("board");
const seek = $<HTMLInputElement>("seek");
let picture: Picture | undefined;
let pictureName = "pearl";
let plate: PlateInfo | undefined;
let plateName = "sample plaque";
let result: BurnResult | undefined;
let board: Board | undefined;
let play: Playback | undefined;
let view: View = "burned";
let raf = 0;
let asked = 0;
let drawing = false;
let timer = 0;

const num = (id: string) => Number($<HTMLInputElement>(id).value);
const on = (id: string) => $<HTMLInputElement>(id).checked;
const say = (text: string, kind: "" | "busy" | "bad" = "") => { const s = $("status"); s.textContent = text; s.className = `status ${kind}`; document.documentElement.classList.toggle("working", kind === "busy"); };

/** Asks for a new plan soon; a burst of slider moves makes one plan. */
export function replan(wait = 180): void { clearTimeout(timer); timer = window.setTimeout(() => void run(), wait); }

async function run(): Promise<void> {
  if (!picture || !plate) return;
  const mine = ++asked;
  say("Planning the strokes…", "busy");
  $<HTMLButtonElement>("download").disabled = true;
  try {
    const r = await ask("burn", {
      picture,
      look: { size: num("size"), cx: num("left"), cy: num("up"), brightness: num("brightness"), contrast: num("contrast"), mode: on("line") ? "line" : "photo", localContrast: on("even"), sharpen: on("sharpen"), invert: on("invert"), oval: on("oval"), fade: on("fade") ? 4 : 0 },
      brush: { temp: num("temp"), slowest: num("slowest"), pitch: num("pitch"), trim: num("trim") },
      profile: profile.saved,
    });
    if (mine !== asked) return;
    show(r);
  } catch (e) {
    if (mine !== asked) return;
    stop();
    result = undefined;
    drawEmpty();
    facts();
    say((e as Error).message, "bad");
  }
}

function show(r: BurnResult): void {
  result = r;
  board = new Board(canvas, plate!.mask, profile.curve, plate!.grain);
  play = new Playback(board, r.strokes);
  facts();
  const ok = r.safety.safe;
  $<HTMLButtonElement>("download").disabled = !ok;
  say(ok ? "Ready. The print file passed every safety check." : "This file failed a safety check, so it cannot be downloaded.", ok ? "" : "bad");
  if (view !== "burned" || calm()) { seek.value = "1000"; draw(); } else animate();
}

function drawEmpty(): void {
  if (!plate) return;
  board = new Board(canvas, plate.mask, profile.curve, plate.grain);
  play = undefined;
  board.paint(); copy();
}

/** On phones a small plate stays in the bottom bar while the settings are on screen. */
function copy(): void {
  const b = $("mini"); if (b.hidden) return; const c = b.querySelector("canvas")!, g = c.getContext("2d")!;
  g.clearRect(0, 0, c.width, c.height); g.drawImage(canvas, 0, 0, c.width, c.height);
}

function draw(): void {
  if (!board || !result || !play) return;
  const part = Number(seek.value) / 1000;
  $("legend").hidden = view !== "speeds";
  if (view === "wanted") board.paint({ grid: result.want, scale: result.darkest });
  else {
    const at = play.seek(part);
    if (view === "speeds") board.speeds(result.strokes, play.done); else play.paint();
    if (part < 1) board.nozzle(at.x, at.y);
    $("clock").textContent = part < 1 ? `${minutes(part * play.seconds)} of ${minutes(play.seconds)}, moving at ${at.speed.toFixed(1)} mm/s` : `Finished after ${minutes(play.seconds)} of brushing`;
  }
  $("timeline").classList.toggle("off", view === "wanted");
  copy();
  seek.setAttribute("aria-valuetext", $("clock").textContent ?? "");
}

function stop(): void { cancelAnimationFrame(raf); raf = 0; $("play").textContent = "Play"; }

function animate(): void {
  stop();
  const LENGTH = 9000;
  if (Number(seek.value) >= 1000) seek.value = "0";
  const from = performance.now() - (Number(seek.value) / 1000) * LENGTH;
  $("play").textContent = "Pause";
  const step = (now: number) => {
    const part = Math.min(1, (now - from) / LENGTH);
    seek.value = String(Math.round(part * 1000));
    draw();
    if (part < 1) raf = requestAnimationFrame(step); else stop();
  };
  raf = requestAnimationFrame(step);
}

function facts(): void {
  const p = plate, r = result;
  $("plate-name").textContent = p ? `${plateName}: ${Math.round(p.width)} × ${Math.round(p.height)} mm top face, ${p.topZ} mm high, head ${p.tool + 1}, ${p.filament}` : "No sliced file yet";
  $("warnings").replaceChildren(...(p?.warnings ?? []).map((w) => Object.assign(document.createElement("li"), { textContent: w })));
  $("fact-time").textContent = r ? minutes(r.safety.brushSeconds) : "–";
  $("fact-path").textContent = r ? `${(r.contactMm / 1000).toFixed(1)} m` : "–";
  $("fact-temp").textContent = r ? `${r.strokes.temp} °C` : "–";
  const list = $("checks");
  list.replaceChildren(...(r?.safety.findings ?? []).map((f) => {
    const li = document.createElement("li");
    li.className = f.ok ? "ok" : "bad";
    li.textContent = f.ok ? f.rule : `${f.rule}: ${f.detail}${f.line ? ` (line ${f.line})` : ""}`;
    return li;
  }));
  $("check-title").textContent = r ? `${r.safety.findings.filter((f) => f.ok).length} of ${r.safety.findings.length} safety checks passed` : "Safety checks";
  $("source").textContent = profile.saved ? `Shades come from your own test plate, “${profile.saved.name}”.` : "Shades are predicted from published lab data for wood PLA. Print a test plate to match your own spool.";
  $("forget").hidden = !profile.saved;
}

const SAMPLE = "Sample plaque";
let full = false;
export function setPicture(p: Picture, name: string, mode: "photo" | "line" | "drawing"): void {
  picture = p;
  pictureName = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "picture";
  $<HTMLInputElement>(mode === "line" ? "line" : "photo").checked = true;
  // A drawing already has the shades it wants, so nothing is evened out or sharpened.
  if (mode === "drawing") {
    const size = $<HTMLInputElement>("size");
    size.value = size.max;
    label(size);
    for (const id of ["even", "sharpen"]) $<HTMLInputElement>(id).checked = false;
  } else if (drawing) for (const id of ["even", "sharpen"]) $<HTMLInputElement>(id).checked = true;
  // Only the portrait starts as an oval. It would cut the ends off a name and the corners off a view.
  $<HTMLInputElement>("oval").checked = name === SAMPLES[0][1];
  drawing = mode === "drawing";
  // The home page shows times at full size, so its link opens at full size.
  if (full) { full = false; set("size", Math.min(60, (60 * p.width) / p.height)); $<HTMLInputElement>("oval").checked = false; }
  if (view !== "burned") { view = "burned"; document.querySelector<HTMLInputElement>("input[name=view][value=burned]")!.checked = true; }
  for (const b of document.querySelectorAll<HTMLButtonElement>("#samples button")) b.setAttribute("aria-pressed", String(b.dataset.name === name));
  replan(0);
}

async function takePicture(b: Blob, name: string): Promise<void> {
  try { setPicture(await readPictureFile(b), name, "photo"); } catch (e) { say((e as Error).message, "bad"); }
}

async function takePlate(load: () => Promise<PlateInfo>, name: string): Promise<void> {
  say("Reading the sliced file…", "busy");
  try {
    plate = await load();
    plateName = name;
    const size = $<HTMLInputElement>("size");
    size.max = String(Math.max(20, Math.floor(Math.max(plate.width, plate.height))));
    size.value = String(Math.min(50, Math.round(Math.min(plate.width, plate.height) - 8)));
    label(size);
    replan(0);
  } catch (e) { say((e as Error).message, "bad"); }
}

const set = (id: string, value: number) => { const i = $<HTMLInputElement>(id); i.value = String(value); label(i); };

function label(input: HTMLInputElement): void {
  const o = document.querySelector<HTMLOutputElement>(`output[for="${input.id}"]`);
  if (o) o.textContent = `${input.value}${input.dataset.unit ?? ""}`;
}

export function startBurn(): void {
  for (const [key, title] of SAMPLES) {
    const b = document.createElement("button");
    b.type = "button"; b.dataset.name = title; b.title = title;
    b.innerHTML = `<img src="${THUMBS[`../../samples/thumbs/${key}.webp`]}" alt="${title}" width="72" height="72">`;
    b.addEventListener("click", async () => {
      try { await takePicture(await (await fetch(PICTURES[`../../samples/${key}.jpg`])).blob(), title); } catch { say("The sample could not be loaded. Check your connection and try again.", "bad"); }
    });
    $("samples").append(b);
  }
  fileBox($("picture-box"), $<HTMLInputElement>("picture-file"), (f) => void takePicture(f, f.name.replace(/\.\w+$/, "")));
  $("words-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const t = $<HTMLInputElement>("words").value.trim();
    if (t) void textPicture(t).then((p) => setPicture(p, t, "line"));
  });
  fileBox($("plate-box"), $<HTMLInputElement>("plate-file"), (f) => void takePlate(async () => ask("sliced", { text: sliceText(new Uint8Array(await f.arrayBuffer()), f.name) }), f.name));
  $("plate-sample").addEventListener("click", () => void takePlate(samplePlate, "Sample plaque"));
  $("stl").addEventListener("click", () => {
    const shape = $<HTMLSelectElement>("shape").value as Shape, size = num("plate-size");
    save(plateStl(shape, size), `heatbrush-${shape}-${size}.stl`, "model/stl");
  });
  for (const i of document.querySelectorAll<HTMLInputElement>("#burn input[type=range]:not(#seek), #burn .plan-input")) {
    label(i);
    i.addEventListener("input", () => { label(i); if (i.id !== "plate-size") replan(); });
  }
  seek.addEventListener("input", () => { stop(); draw(); });
  $("play").addEventListener("click", () => (raf ? stop() : animate()));
  for (const r of document.querySelectorAll<HTMLInputElement>("input[name=view]")) r.addEventListener("change", () => { view = r.value as View; stop(); if (view !== "burned") seek.value = "1000"; draw(); });
  $("download").addEventListener("click", () => { if (!result?.safety.safe) return; const file = `${pictureName}-heatbrush.gcode`; save(result.output, file);
    const s = $("status"), link = (href: string, text: string) => Object.assign(document.createElement("a"), { href, textContent: text }); s.className = "status done";
    s.replaceChildren(`Saved ${file}${plateName === SAMPLE ? ", for the sample plaque" : ""}. First time? `, link("#test", "Print the test plate"), " first, then ", link("./guide#burn", "follow the steps"), "."); });
  $("snap").addEventListener("click", () => {
    // The plate as it looks now, on a square of the bench.
    const S = 1200, c = document.createElement("canvas"); c.width = S; c.height = S + 90; const g = c.getContext("2d")!, w = g.createRadialGradient(S / 2, S * 0.42, 60, S / 2, S * 0.5, S * 0.8);
    w.addColorStop(0, "#2b7f78"); w.addColorStop(1, "#06191f"); g.fillStyle = w; g.fillRect(0, 0, S, S + 90); g.shadowColor = "#000a"; g.shadowBlur = 50; g.shadowOffsetY = 26; g.drawImage(canvas, 90, 80, S - 180, S - 180); g.shadowColor = "#0000";
    g.fillStyle = "#fff4e4"; g.textAlign = "center"; g.font = "650 30px Hanken, sans-serif"; g.fillText("Preview from a HeatBrush print file, heatbrush.prashantthakur.dev", S / 2, S + 24);
    c.toBlob(async (b) => { if (b) save(new Uint8Array(await b.arrayBuffer()), `${pictureName}-preview.png`, "image/png"); });
  });
  $("forget").addEventListener("click", () => profile.set());
  new IntersectionObserver(([e]) => { $("mini").hidden = e.isIntersecting; copy(); }, { threshold: 0.35 }).observe(canvas);
  $("mini").addEventListener("click", () => canvas.scrollIntoView({ block: "center", behavior: calm() ? "auto" : "smooth" }));
  $("quick").addEventListener("click", () => {
    set("size", picture ? QUICK.size * Math.min(1, picture.width / picture.height) : QUICK.size);
    set("slowest", QUICK.slowest);
    if (!drawing && !$<HTMLInputElement>("line").checked) $<HTMLInputElement>("oval").checked = true;
    replan(0);
  });
  const useTrim = () => set("trim", profile.saved?.trim ?? 0);
  useTrim();
  profile.watch(useTrim);
  profile.watch(() => { facts(); replan(0); });
  void (async () => {
    await takePlate(samplePlate, SAMPLE);
    const q = new URLSearchParams(location.search), name = q.get("name")?.trim().slice(0, 24), key = q.get("picture"); full = q.get("size") === "full";
    const made = q.get("from") === "play" ? handed() : undefined;
    if (made) { try { setPicture(await readPictureFile(await (await fetch(made.url)).blob()), made.name, made.mode); return; } catch { /* fall through to the sample */ } }
    if (name) { $<HTMLInputElement>("words").value = name; setPicture(await textPicture(name), name, "line"); }
    else document.querySelectorAll<HTMLButtonElement>("#samples button")[Math.max(0, SAMPLES.findIndex(([k]) => k === key))].click();
  })();
}
