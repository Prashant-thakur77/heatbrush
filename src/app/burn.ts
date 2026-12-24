import { ask } from "./ask";
import { Board, Playback } from "./board";
import { $, calm, fileBox, minutes, readPictureFile, save, textPicture } from "./dom";
import { isSvg } from "./svg";
import { bestShine, getSample, profile, sample } from "./state";
import { brushOf, lookOf, readProject, shineOf, SLIDERS, SWITCHES, writeProject, type Settings } from "../core/project";
import { sliceText } from "../core/threemf";
import { plateStl, type Shape } from "../core/plate";
import { QUICK, VERSION } from "../core/job";
import { FILAMENTS } from "../core/gloss";
import { handed } from "../site/hand-over";
import type { Picture } from "../core/image";
import { overlapGain } from "../core/heat";
import { notesFor } from "../core/gcode";
import { QR_SQUARE, qrCode } from "../core/qr";
import { askSpot, lineOf } from "../core/spot";
import { printRecord } from "../core/record";
import type { BurnResult, PlateInfo } from "./worker";

const PICTURES = import.meta.glob<string>("../../samples/*.jpg", { query: "?url", import: "default", eager: true });
const THUMBS = import.meta.glob<string>("../../samples/thumbs/*.webp", { query: "?url", import: "default", eager: true });
const SAMPLES: [string, string][] = [
  ["pearl", "Girl with a Pearl Earring"], ["dog", "A good dog"], ["wave", "The Great Wave"], ["hare", "Young Hare"],
  ["mona", "Mona Lisa"], ["vangogh", "Van Gogh"], ["lincoln", "Abraham Lincoln"], ["earth", "Earth from the Moon"],
];

const SHAPES = import.meta.glob<string>("../../samples/shapes/*.png", { query: "?url", import: "default", eager: true });
const SHAPE_NAMES = ["Snowflake", "Star", "Heart", "Moon", "Paw", "Leaf"];

type View = "burned" | "wanted" | "speeds" | "worst";

const canvas = $<HTMLCanvasElement>("board");
const seek = $<HTMLInputElement>("seek");
let pictures: Picture[] = [];
let finish: "wood" | "shine" = "wood";
let paint = "Blue";
let pictureName = "pearl";
/** A second shape on the same shiny plate */
let second: { name: string; picture: Picture } | undefined;
/** Squares along one side of a QR code, while one is on the plate */
let squares = 0;
/** What a link to this plate has to say. Your own pictures stay on your device, so they get no link. */
let about: Record<string, string> | undefined;
let plate: PlateInfo | undefined;
let plateName = "Sample plaque";
/** The sliced file as text, so a saved project can carry it */
let sliced = "";
/** Count the pictures and plates asked for. One that arrives late, after something newer, is dropped. */
let turn = 0, plateTurn = 0;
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

/** Whether the last plan still matches what is on the bench */
let fresh = false;
/** The file can be downloaded only while it is up to date and safe. It is held back while something new loads, so a quick tap never gets the old one. */
const offer = (now = true) => { $<HTMLButtonElement>("download").disabled = !(now && fresh && result?.safety.safe); };

/** Asks for a new plan soon; a burst of slider moves makes one plan. The old file is out of date from here on. */
export function replan(wait = 180): void { if (pictures.length && plate) { fresh = false; offer(); } clearTimeout(timer); timer = window.setTimeout(() => void run(), wait); }

const settings = () => Object.fromEntries([...Object.keys(SLIDERS).map((id) => [id, num(id)]), ...SWITCHES.map((id) => [id, on(id)])]) as Settings;

async function run(): Promise<void> {
  if (!pictures.length || !plate) return;
  const mine = ++asked;
  say("Planning the strokes…", "busy");
  fresh = false; offer();
  const shiny = finish === "shine", now = settings();
  try {
    const r = await ask("burn", {
      pictures,
      shine: shiny ? shineOf(now) : undefined,
      second: shiny && plate.plates === 1 ? second?.picture : undefined,
      look: lookOf(now, shiny),
      brush: brushOf(now),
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

let light = { x: 0.36, y: 0.62 };
function newBoard(): Board {
  const b = new Board(canvas, plate!.mask, profile.curve, plate!.grain);
  if (finish === "shine") b.gloss = { base: FILAMENTS[paint], light };
  return b;
}

/** The lamp over a polished plate follows the pointer. Left alone, it drifts, so the shine shows. */
let lamp = 0, touched = 0;
/** Around a plate with two pictures. It lingers in front and at the sides, where one picture shows on its own. */
const around = (t: number) => { const a = t - 0.22 * Math.sin(4 * t); return { x: 0.5 + 0.42 * Math.sin(a), y: 0.5 - 0.42 * Math.cos(a) }; };
function sway(now: number): void {
  lamp = 0;
  if (finish !== "shine" || !result) return;
  if (!raf && $("burn").offsetParent && seen && !document.hidden && now - touched > 2500) { light = board?.other ? around(now / 1900) : { x: 0.5 + 0.34 * Math.sin(now / 1700), y: 0.6 + 0.12 * Math.cos(now / 2300) }; relight(); }
  lamp = requestAnimationFrame(sway);
}
let seen = true;
const relight = () => { board?.shineOn(light); copy(); };
const wake = () => { if (!lamp && !calm() && finish === "shine") lamp = requestAnimationFrame(sway); };

function show(r: BurnResult): void {
  result = r;
  board = newBoard();
  play = new Playback(board, r.strokes, finish === "shine" && !!second && plate!.plates === 1);
  facts();
  const ok = r.safety.safe;
  fresh = true; offer();
  say(ok ? "Ready. The print file passed every safety check." : "This file failed a safety check, so it cannot be downloaded.", ok ? "" : "bad");
  if (view !== "burned" || calm()) { seek.value = "1000"; draw(); } else animate();
  wake(); tell(); void record();
}

function drawEmpty(): void {
  if (!plate) return;
  board = newBoard();
  play = undefined;
  board.paint(); copy();
}

/** On phones a small plate stays in the bottom bar while the settings are on screen. */
function copy(): void {
  const b = $("mini"); if (b.hidden) return; const c = b.querySelector("canvas")!, g = c.getContext("2d")!;
  g.clearRect(0, 0, c.width, c.height); g.drawImage(canvas, 0, 0, c.width, c.height);
}

/** Back to the plain preview */
function burned(): void { if (view === "burned") return; view = "burned"; document.querySelector<HTMLInputElement>("input[name=view][value=burned]")!.checked = true; $("worst-note").hidden = true; }

function draw(): void {
  if (!board || !result || !play) return;
  const part = Number(seek.value) / 1000;
  $("legend").hidden = view !== "speeds";
  $("worst-note").hidden = view !== "worst";
  board.heatCounts(counts());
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

/** Rows overlap, and the preview adds up their heat. Nobody has checked that on a U1, so one view shows the plate if each spot only gets the heat of one pass. */
const counts = () => (view === "worst" ? 1 / overlapGain(num("pitch")) : 1);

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
  $("plate-name").textContent = p ? `${plateName}: ${p.plates > 1 ? `${p.plates} plates of ${Math.round(p.each.width)} × ${Math.round(p.each.height)} mm` : `${Math.round(p.width)} × ${Math.round(p.height)} mm top face`}, ${p.topZ} mm high, head ${p.tool + 1}, ${p.filament}` : "No sliced file yet";
  $("warnings").replaceChildren(...notesFor(p?.warnings ?? [], finish === "shine" ? "shine" : "burn").map((w) => Object.assign(document.createElement("li"), { textContent: w })));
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
  $("source").textContent = finish === "shine" && second && p?.plates === 1 ? "A drawing, not a photo. Move the lamp in front of the plate for the first picture and to the side for the second. How clearly they take turns depends on your filament." : finish === "shine" ? "A drawing of matt and shiny plastic, not a photo. How strong the shine is depends on your filament and light. Move over the plate to move the lamp." : profile.setAside ? (profile.saved ? `Shades come from the opened project, “${profile.saved.name}”.` : "The opened project uses the published lab data, not your own shades.") : profile.saved ? `Shades come from your own test plate, “${profile.saved.name}”.` : "Shades are predicted from published lab data for wood PLA. Print a test plate to match your own spool.";
  // Your own test plate already says what your wood does, so there is no worst case to show.
  $("worst").hidden = profile.curve.measured; if (profile.curve.measured && view === "worst") burned();
  $("forget").hidden = finish === "shine" || !(profile.saved || profile.setAside); $("forget").textContent = profile.setAside ? "Go back to the shades I had" : "Go back to the lab data";
  $("share").hidden = !about;
  const square = squares ? num("size") / squares : 0;
  $("qr-note").hidden = !squares;
  if (squares) $("qr-note").textContent = square < QR_SQUARE - 0.005 ? `Each square is only ${square.toFixed(1)} mm wide. Make the picture wider, or use a shorter link.` : `Each square is ${square.toFixed(1)} mm wide, enough for a computer to read the code back from this preview. Try it with your phone before you print.`;
  const many = (p?.plates ?? 1) > 1; $("two-box").hidden = many;
  $("words-label").textContent = many ? "Or write a name for each" : "Or write a name";
  $<HTMLInputElement>("words").placeholder = many ? "Maya, Leo, Zara" : "Maya";
  $("set-note").hidden = !many;
  if (many) $("set-note").textContent = `This file has ${p!.plates} plates. One picture goes on all of them. Or write up to ${p!.plates} names with commas between them. The brush head is picked up once.`;
}

const fileName = () => `${pictureName}${finish === "shine" && second && plate?.plates === 1 ? `-${second.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}` : ""}-${finish === "shine" ? "shine" : "heatbrush"}.gcode`;

/** What was added, in plain text. Written only while the box is open, because the fingerprint covers the whole file. */
async function record(): Promise<void> {
  const r = result, box = $<HTMLDetailsElement>("record-box");
  if (!r || !box.open) return;
  const text = await printRecord(fileName(), r.output, r.strokes, r.safety);
  if (r === result) $("record").textContent = text;
}

/** The spot someone asked about, on the bed in mm */
let spot: { x: number; y: number } | undefined;
/** Says why a spot looks the way it does: which line of the file, how fast, and where the shade comes from. The card sits across from the spot. */
function tell(): void {
  const card = $("spot"), mark = $("spot-mark");
  card.hidden = mark.hidden = !(spot && board && result && finish === "wood" && view !== "wanted" && view !== "worst");
  if (card.hidden || !spot || !board || !result) return;
  const { px, py } = board.toCanvas(spot.x, spot.y), size = Math.min(canvas.clientWidth, canvas.clientHeight), k = size / canvas.width;
  mark.style.left = `${(canvas.clientWidth - size) / 2 + px * k}px`; mark.style.top = `${(canvas.clientHeight - size) / 2 + py * k}px`;
  card.classList.toggle("low", py < canvas.height / 2);
  const s = askSpot(result.strokes, spot.x, spot.y, profile.curve), bold = (text: string) => Object.assign(document.createElement("strong"), { textContent: text });
  if (!s) { card.replaceChildren(bold("Bare wood"), "The brush never touches this spot."); return; }
  const code = Object.assign(document.createElement("code"), { textContent: `line ${s.line.toLocaleString("en")}: ${lineOf(result.output, s.line)}` });
  const from = profile.curve.measured ? "The shade is read from your own test plate." : `On the lab's curve this is one pass at ${s.like < 10 ? s.like.toFixed(1) : Math.round(s.like)} mm/s and 340 °C.`;
  card.replaceChildren(bold(`Shade ${Math.round(s.shade * 100)} of 100`), code, `Passes at ${s.speed.toFixed(1)} mm/s.${s.rows > 1 ? ` ${Math.round(s.beside * 100)}% of the heat comes from the rows beside it.` : ""} ${from}${s.guess ? " No published sample is this dark, so the colour is a guess." : ""}`);
}

const SAMPLE = "Sample plaque", SET = "Six sample tags", samples = new Set([SAMPLE, SET]);
let full = false;
export function setPicture(given: Picture | Picture[], name: string, mode: "photo" | "line" | "drawing"): void {
  const p = Array.isArray(given) ? given[0] : given; turn++;
  pictures = Array.isArray(given) ? given : [given]; about = undefined; squares = 0;
  if (mode === "drawing" && finish === "shine") setFinish("wood", false);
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
  burned();
  for (const b of document.querySelectorAll<HTMLButtonElement>(".samples button")) b.setAttribute("aria-pressed", String(b.dataset.name === name));
  replan(0);
}

/** One name, or several with commas when the file has several plates */
async function useNames(text: string): Promise<void> {
  const names = (plate && plate.plates > 1 ? text.split(/[,;]/) : [text]).map((t) => t.trim().slice(0, 24)).filter(Boolean);
  if (!names.length) return;
  await pick(() => Promise.all(names.map(textPicture)), names.join(", "), "line", { name: names.join(",") });
}

function useCode(text: string): void {
  try {
    const code = qrCode(text); setPicture(code.picture, "QR code", "line"); squares = code.squares; about = { qr: text.trim() };
    set("size", Math.min(Number($<HTMLInputElement>("size").max), Math.ceil(squares * 1.8))); facts();
  } catch (e) { say((e as Error).message, "bad"); }
}

/** Puts a second shape or word on the plate, or takes it off again. */
async function useSecond(title: string): Promise<void> {
  offer(false);
  try { second = second?.name === title ? undefined : { name: title, picture: shapeUrl(title) ? await readPictureFile(await (await fetch(shapeUrl(title))).blob()) : await textPicture(title) }; } catch { say("The shape could not be loaded. Check your connection and try again.", "bad"); offer(); return; }
  for (const b of $("seconds").children) b.setAttribute("aria-pressed", String((b as HTMLElement).dataset.shape === second?.name));
  replan(0);
}
const shapeUrl = (title: string) => SHAPES[`../../samples/shapes/${title.toLowerCase()}.png`];

/** Everything a friend needs to open the same plate. It sits after the #, which browsers never send to a server. */
function link(): string {
  const q = new URLSearchParams(about);
  if (finish === "shine") { q.set("finish", "shine"); q.set("colour", paint.toLowerCase()); if (second && plate?.plates === 1) q.set("second", shapeUrl(second.name) ? second.name.toLowerCase() : second.name); }
  if (plateName === SET) q.set("plate", "tags");
  return `${location.origin}${location.pathname}#${q}`;
}

/** Loads a picture and puts it on the plate, unless something newer was chosen in the meantime. */
async function pick(load: () => Promise<Picture | Picture[]>, name: string, mode: "photo" | "line", tell?: Record<string, string>): Promise<void> {
  const mine = ++turn; offer(false);
  try {
    const p = await load(); if (mine !== turn) return;
    setPicture(p, name, mode); if (tell) { about = tell; facts(); }
  } catch (e) { if (mine === turn) { say((e as Error).message, "bad"); offer(); } }
}

const widest = (p: PlateInfo) => Math.max(20, Math.floor(Math.max(p.each.width, p.each.height)));

/** Says whether this plate is the one on the bench afterwards. */
async function takePlate(load: () => Promise<string>, name: string): Promise<boolean> {
  const mine = ++plateTurn; offer(false);
  say("Reading the sliced file…", "busy");
  try {
    const text = await load(); if (mine !== plateTurn) return false;
    const info = await ask("sliced", { text }); if (mine !== plateTurn) return false;
    plate = info; sliced = text; plateName = name; spot = undefined;
    const size = $<HTMLInputElement>("size");
    const { width, height } = plate.each;
    size.max = String(widest(plate));
    size.value = String(plate.plates > 1 ? Math.round(width - 6) : Math.min(50, Math.round(Math.min(width, height) - 8)));
    set("shine-temp", Math.round(plate.shineTemp / 5) * 5);
    label(size);
    replan(0);
    return true;
  } catch (e) { if (mine === plateTurn) { say((e as Error).message, "bad"); offer(); } return false; }
}

function saveProject(): void {
  if (!plate || !pictures.length) return;
  const pair = finish === "shine" ? second : undefined, file = `${pictureName}.heatbrush`;
  save(writeProject({ finish, colour: paint, name: pictureName, pictures, second: pair, squares, drawing, about, settings: settings(), plate: { name: plateName, sliced }, profile: finish === "wood" ? profile.saved : undefined }), file, "application/octet-stream");
  $("project-say").textContent = `Saved ${file} on your device.`;
}

/** Everything is read and checked first. Only then does the bench change, all at once. */
async function openProject(f: File): Promise<void> {
  const note = $("project-say"); note.textContent = "Opening the project…";
  try {
    const p = readProject(new Uint8Array(await f.arrayBuffer())), text = p.plate.sliced, info = await ask("sliced", { text, peek: true });
    if (p.settings.size > widest(info) || p.pictures.length > info.plates) throw new Error("This project cannot be opened: its pictures do not fit its plate. Nothing was changed.");
    turn++; plateTurn++; const mine = plateTurn; await ask("sliced", { text }); if (mine !== plateTurn) return;
    profile.borrow(p.finish === "shine" ? profile.saved : p.profile); setFinish(p.finish, false); usePaint(p.colour);
    plate = info; sliced = text; plateName = p.plate.name; full = false; spot = undefined;
    pictures = p.pictures; second = p.second; squares = p.squares; drawing = p.drawing; about = p.about; pictureName = p.name;
    $<HTMLInputElement>("size").max = String(widest(info));
    for (const id of Object.keys(SLIDERS) as (keyof typeof SLIDERS)[]) set(id, p.settings[id]);
    for (const id of SWITCHES) $<HTMLInputElement>(id).checked = p.settings[id];
    $<HTMLInputElement>("photo").checked = !p.settings.line;
    for (const b of document.querySelectorAll(".samples button")) b.setAttribute("aria-pressed", String(!!second && (b as HTMLElement).dataset.shape === second.name));
    facts(); replan(0);
    note.textContent = `Opened ${f.name}.${p.version === VERSION ? "" : ` It was saved with version ${p.version}, and this is ${VERSION}. The print file may differ a little.`}`;
  } catch (e) { note.textContent = (e as Error).message; }
}

const set = (id: string, value: number) => { const i = $<HTMLInputElement>(id); i.value = String(value); label(i); };

function label(input: HTMLInputElement): void {
  const o = document.querySelector<HTMLOutputElement>(`output[for="${input.id}"]`);
  if (o) o.textContent = `${input.value}${input.dataset.unit ?? ""}`;
}

/** Wood burns brown, any other PLA turns shiny. Same head, same steps. */
export function setFinish(to: "wood" | "shine", load = true): void {
  finish = to;
  const shiny = to === "shine";
  document.body.classList.toggle("shiny", shiny);
  document.querySelector<HTMLInputElement>(`input[name=finish][value=${to}]`)!.checked = true;
  $("burn-title").textContent = shiny ? "Polish a shape" : "Burn a picture";
  $("burn-lead").textContent = shiny ? "The same empty head at normal print heat. It should make a shape glossy on a matt plate, in any PLA colour and in a few minutes." : "Pick a picture and download one print file. It starts with our sample plaque; add your own sliced plate in step 2.";
  canvas.setAttribute("aria-label", shiny ? "Preview of the plate with its polished parts, drawn from the finished print file. Arrow keys move the lamp." : "Preview of the burned plate, drawn from the finished print file. Arrow keys pick a spot and tell why it gets its shade.");
  burned();
  const b = bestShine.get(); if (b) { set("shine-speed", b.speed); set("shine-trim", b.trim); }
  if (!load) return;
  fresh = false; offer();
  const first = () => document.querySelector<HTMLButtonElement>(shiny ? "#shapes button" : "#samples button")!.click();
  // Swap the sample for one in the right filament. A visitor's own file stays.
  if (samples.has(plateName)) void takePlate(() => sample(plateName === SET, shiny), plateName).then((there) => { if (there) first(); }); else first();
}

function usePaint(name: string): void {
  paint = name; for (const o of $("paints").children) o.setAttribute("aria-pressed", String((o as HTMLElement).title === name));
  if (board?.gloss) { board.gloss.base = FILAMENTS[name]; relight(); }
}

export function startBurn(): void {
  for (const title of SHAPE_NAMES) {
    const b = document.createElement("button"), url = shapeUrl(title);
    b.type = "button"; b.dataset.name = title; b.title = title; b.innerHTML = `<img src="${url}" alt="${title}" width="72" height="72">`;
    b.addEventListener("click", () => void pick(async () => readPictureFile(await (await getSample(url)).blob()), title, "line", { picture: title.toLowerCase() }));
    $("shapes").append(b);
    const o = document.createElement("button"); o.type = "button"; o.dataset.shape = title; o.title = title; o.setAttribute("aria-pressed", "false"); o.innerHTML = `<img src="${url}" alt="${title}, second picture" width="72" height="72">`;
    o.addEventListener("click", () => void useSecond(title)); $("seconds").append(o);
  }
  for (const [name, rgb] of Object.entries(FILAMENTS)) {
    const b = document.createElement("button"); b.type = "button"; b.title = name; b.setAttribute("aria-label", name); b.setAttribute("aria-pressed", String(name === paint)); b.style.setProperty("--c", `rgb(${rgb.join()})`);
    b.addEventListener("click", () => usePaint(name));
    $("paints").append(b);
  }
  for (const r of document.querySelectorAll<HTMLInputElement>("input[name=finish]")) r.addEventListener("change", () => setFinish(r.value as "wood" | "shine"));
  const point = (e: PointerEvent) => { if (finish !== "wood" || !board) return; const r = canvas.getBoundingClientRect(), k = canvas.width / Math.min(r.width, r.height), at = board.toBed((e.clientX - r.left - (r.width - canvas.width / k) / 2) * k, (e.clientY - r.top - (r.height - canvas.height / k) / 2) * k); spot = board.has(at.x, at.y) ? at : undefined; tell(); };
  canvas.addEventListener("pointermove", (e) => { if (e.pointerType === "mouse") point(e); });
  canvas.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") { spot = undefined; tell(); } });
  canvas.addEventListener("click", (e) => point(e as PointerEvent));
  canvas.addEventListener("blur", () => { spot = undefined; tell(); });
  $("ask").textContent = `${matchMedia("(pointer: coarse)").matches ? "Tap" : "Point at"} a spot to see why it gets its shade.`;
  canvas.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && spot) { spot = undefined; tell(); return; }
    const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key]; if (!step || !board || !plate) return;
    e.preventDefault();
    if (finish === "shine") { touched = performance.now(); light = { x: Math.min(1, Math.max(0, light.x + step[0] * 0.05)), y: Math.min(1, Math.max(0, light.y + step[1] * 0.05)) }; if (!raf) relight(); return; }
    const from = spot ?? { x: plate.x, y: plate.y }, to = spot ? { x: from.x + step[0], y: from.y + step[1] } : from;
    if (board.has(to.x, to.y)) { spot = to; tell(); }
  });
  canvas.addEventListener("pointermove", (e) => { if (finish !== "shine" || !board) return; const r = canvas.getBoundingClientRect(); touched = performance.now(); light = { x: (e.clientX - r.left) / r.width, y: 1 - (e.clientY - r.top) / r.height }; if (!raf) relight(); });

  for (const [key, title] of SAMPLES) {
    const b = document.createElement("button");
    b.type = "button"; b.dataset.name = title; b.title = title;
    b.innerHTML = `<img src="${THUMBS[`../../samples/thumbs/${key}.webp`]}" alt="${title}" width="72" height="72">`;
    b.addEventListener("click", () => void pick(async () => readPictureFile(await (await getSample(PICTURES[`../../samples/${key}.jpg`])).blob()), title, "photo", { picture: key }));
    $("samples").append(b);
  }
  fileBox($("picture-box"), $<HTMLInputElement>("picture-file"), (f) => void pick(() => readPictureFile(f), f.name.replace(/\.\w+$/, ""), isSvg(f) ? "line" : "photo"));
  $("words-form").addEventListener("submit", (e) => {
    e.preventDefault();
    void useNames($<HTMLInputElement>("words").value);
  });
  $("qr-form").addEventListener("submit", (e) => { e.preventDefault(); useCode($<HTMLInputElement>("qr").value); });
  $("second-form").addEventListener("submit", (e) => { e.preventDefault(); const t = $<HTMLInputElement>("second-word").value.trim(); if (t && t !== second?.name) void useSecond(t); });
  $("share").addEventListener("click", async () => {
    const url = link(), b = $("share"), was = b.textContent;
    try { if (matchMedia("(pointer: coarse)").matches && navigator.share) await navigator.share({ title: "HeatBrush", url }); else { await navigator.clipboard.writeText(url); b.textContent = "Link copied"; setTimeout(() => { b.textContent = was; }, 1800); } } catch (e) { if ((e as Error).name !== "AbortError") prompt("Copy this link", url); }
  });
  fileBox($("plate-box"), $<HTMLInputElement>("plate-file"), (f) => void takePlate(async () => sliceText(new Uint8Array(await f.arrayBuffer()), f.name), f.name));
  fileBox($("project"), $<HTMLInputElement>("project-file"), (f) => void openProject(f));
  $("project-save").addEventListener("click", saveProject);
  $("plate-sample").addEventListener("click", () => void takePlate(() => sample(false, finish === "shine"), SAMPLE));
  $("plate-set").addEventListener("click", () => void takePlate(() => sample(true, finish === "shine"), SET));
  $("stl").addEventListener("click", () => {
    const shape = $<HTMLSelectElement>("shape").value as Shape, size = num("plate-size"), count = num("plate-count"), out = $("stl-say");
    try { save(plateStl(shape, size, 3, count), `heatbrush-${shape}-${size}${count > 1 ? `-x${count}` : ""}.stl`, "model/stl"); out.textContent = ""; } catch (e) { out.textContent = (e as Error).message; }
  });
  for (const i of document.querySelectorAll<HTMLInputElement>("#burn input[type=range]:not(#seek), #burn .plan-input")) {
    label(i);
    i.addEventListener("input", () => { label(i); if (!i.id.startsWith("plate-")) replan(); });
  }
  seek.addEventListener("input", () => { stop(); draw(); });
  $("play").addEventListener("click", () => (raf ? stop() : animate()));
  for (const r of document.querySelectorAll<HTMLInputElement>("input[name=view]")) r.addEventListener("change", () => { view = r.value as View; stop(); if (view !== "burned") seek.value = "1000"; draw(); tell(); });
  $("record-box").addEventListener("toggle", () => void record());
  $("record-copy").addEventListener("click", async () => { const b = $("record-copy"), was = b.textContent; try { await navigator.clipboard.writeText($("record").textContent ?? ""); b.textContent = "Copied"; setTimeout(() => { b.textContent = was; }, 1800); } catch { getSelection()?.selectAllChildren($("record")); } });
  $("download").addEventListener("click", () => { if (!result?.safety.safe) return; const file = fileName(); save(result.output, file);
    const s = $("status"), link = (href: string, text: string) => Object.assign(document.createElement("a"), { href, textContent: text }); s.className = "status done";
    s.replaceChildren(`Saved ${file}${samples.has(plateName) ? `, for the ${plateName.toLowerCase()}` : ""}. First time? `, link("#test", finish === "shine" ? "Print the shine test" : "Print the test plate"), " first, then ", link("./guide#burn", "follow the steps"), "."); });
  $("snap").addEventListener("click", () => {
    // The plate as it looks now, on a square of the bench.
    const S = 1200, c = document.createElement("canvas"); c.width = S; c.height = S + 90; const g = c.getContext("2d")!, w = g.createRadialGradient(S / 2, S * 0.42, 60, S / 2, S * 0.5, S * 0.8);
    w.addColorStop(0, "#2b7f78"); w.addColorStop(1, "#06191f"); g.fillStyle = w; g.fillRect(0, 0, S, S + 90); g.shadowColor = "#000a"; g.shadowBlur = 50; g.shadowOffsetY = 26; g.drawImage(canvas, 90, 80, S - 180, S - 180); g.shadowColor = "#0000";
    g.fillStyle = "#fff4e4"; g.textAlign = "center"; g.font = "650 30px Hanken, sans-serif"; g.fillText("Preview from a HeatBrush print file, heatbrush.prashantthakur.dev", S / 2, S + 24);
    c.toBlob(async (b) => { if (b) save(new Uint8Array(await b.arrayBuffer()), `${pictureName}-preview.png`, "image/png"); });
  });
  $("forget").addEventListener("click", () => { if (profile.setAside) profile.giveBack(); else profile.set(); });
  new ResizeObserver(tell).observe(canvas);
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; $("mini").hidden = e.isIntersecting; copy(); }, { threshold: 0.35 }).observe(canvas);
  $("mini").addEventListener("click", () => canvas.scrollIntoView({ block: "center", behavior: calm() ? "auto" : "smooth" }));
  $("quick").addEventListener("click", () => {
    const picture = pictures[0];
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
    const q = new URLSearchParams(location.hash.includes("=") ? location.hash.slice(1) : location.search), name = q.get("name")?.trim().slice(0, 120), key = q.get("picture"); full = q.get("size") === "full";
    const colour = Object.keys(FILAMENTS).find((n) => n.toLowerCase() === q.get("colour")); if (colour) document.querySelector<HTMLButtonElement>(`#paints [title=${colour}]`)!.click();
    if (q.get("finish") === "shine") setFinish("shine", false);
    const again = q.get("second")?.trim().slice(0, 24), other = SHAPE_NAMES.find((n) => n.toLowerCase() === again?.toLowerCase()) ?? again, code = q.get("qr")?.slice(0, 200); if (other) await useSecond(other);
    const tags = q.get("plate") === "tags"; await takePlate(() => sample(tags, finish === "shine"), tags ? SET : SAMPLE);
    const made = q.get("from") === "play" ? handed() : undefined;
    if (made) { try { setPicture(await readPictureFile(await (await fetch(made.url)).blob()), made.name, made.mode); return; } catch { /* fall through to the sample */ } }
    if (code) { $<HTMLInputElement>("qr").value = code; useCode(code); }
    else if (name) { $<HTMLInputElement>("words").value = name; await useNames(name); }
    else if (finish === "shine") document.querySelectorAll<HTMLButtonElement>("#shapes button")[Math.max(0, SHAPE_NAMES.findIndex((n) => n.toLowerCase() === key))].click();
    else document.querySelectorAll<HTMLButtonElement>("#samples button")[Math.max(0, SAMPLES.findIndex(([k]) => k === key))].click();
  })();
}
