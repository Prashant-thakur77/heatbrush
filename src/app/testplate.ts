import { toProfile, type Point, type Reading, type SavedProfile } from "../core/calibrate";
import { profileProblems } from "../core/profile";
import { community } from "./community";
import { plateStl } from "../core/plate";
import { sliceText } from "../core/threemf";
import { ask } from "./ask";
import { $, fileBox, minutes, readPictureFile, save } from "./dom";
import { bestShine, getText, profile } from "./state";
import plain from "../../tests/fixtures/pla-test-plate.gcode?url";
import { SHINE_TEST } from "../core/shine";
import { setFinish } from "./burn";
import fixture from "../../tests/fixtures/test-plate.gcode?url";
import practice from "../../samples/practice/test-plate-photo.jpg?url";

const PRACTICE: Point[] = [{ x: 130, y: 150 }, { x: 1080, y: 110 }, { x: 1110, y: 560 }, { x: 100, y: 590 }];
const NAMES = ["top left", "top right", "bottom right", "bottom left"];
const VERDICTS = {
  shades: "The shades in this photo step down clearly, so photographs should work.",
  "two-tone": "Your wood gives light and dark, but few steps between. Use line art and text.",
  none: "This spool hardly changes colour. Try a hotter brush, or another wood filament.",
};

export function startTestPlate(): void {
  const canvas = $<HTMLCanvasElement>("photo-view");
  const pins = NAMES.map((n, i) => {
    const b = document.createElement("button");
    b.type = "button"; b.className = "pin"; b.textContent = String(i + 1);
    b.setAttribute("aria-label", `Corner pin, ${n} of the plate. Move it with the arrow keys.`);
    $("photo-box").append(b);
    return b;
  });
  let photo: ImageData | undefined, corners: Point[] = [], reading: Reading | undefined, made = false;
  const temp = () => Number($<HTMLInputElement>("test-temp").value);
  const say = (t: string, bad = false) => { const s = $("test-status"); s.textContent = t; s.className = `status ${bad ? "bad" : ""}`; };

  const make = async (text: string) => {
    try {
      const r = await ask("test-plate", { text, temp: temp() });
      if (!r.safety.safe) throw new Error("This file failed a safety check: " + r.safety.findings.find((f) => !f.ok)!.detail);
      save(r.output, "test-plate-heatbrush.gcode");
      say(`Saved. The brush part takes ${minutes(r.safety.brushSeconds)}. All ${r.safety.findings.length} safety checks passed.`);
    } catch (e) { say((e as Error).message, true); }
  };
  $("test-temp").addEventListener("input", () => { document.querySelector('output[for="test-temp"]')!.textContent = `${temp()} °C`; });
  $("test-stl").addEventListener("click", () => save(plateStl("test", 80), "heatbrush-test-plate.stl", "model/stl"));
  fileBox($("test-box"), $<HTMLInputElement>("test-file"), (f) => void f.arrayBuffer().then((b) => { try { void make(sliceText(new Uint8Array(b), f.name)); } catch (e) { say((e as Error).message, true); } }));
  $("test-sample").addEventListener("click", () => void getText(fixture).then(make, (e: Error) => say(e.message, true)));

  const sayShine = (t: string, bad = false) => { const s = $("shine-status"); s.textContent = t; s.className = `status ${bad ? "bad" : ""}`; };
  const makeShine = async (text: string) => {
    try {
      const r = await ask("test-plate", { text, shine: true });
      if (!r.safety.safe) throw new Error("This file failed a safety check: " + r.safety.findings.find((f) => !f.ok)!.detail);
      save(r.output, "shine-test-heatbrush.gcode");
      sayShine(`Saved. The brush part takes ${minutes(r.safety.brushSeconds)} at ${r.strokes.temp} °C. All ${r.safety.findings.length} safety checks passed.`);
    } catch (e) { sayShine((e as Error).message, true); }
  };
  fileBox($("shine-box"), $<HTMLInputElement>("shine-file"), (f) => void f.arrayBuffer().then((b) => { try { void makeShine(sliceText(new Uint8Array(b), f.name)); } catch (e) { sayShine((e as Error).message, true); } }));
  $("shine-sample").addEventListener("click", () => void getText(plain).then(makeShine, (e: Error) => sayShine(e.message, true)));
  const best = bestShine.get();
  SHINE_TEST.heights.forEach((trim, row) => SHINE_TEST.speeds.forEach((speed) => {
    const b = document.createElement("button"), height = ["at the surface", "0.05 mm lower", "0.1 mm lower"][row];
    b.type = "button"; b.setAttribute("aria-label", `${speed} mm/s, ${height}`); b.setAttribute("aria-pressed", String(best?.speed === speed && best.trim === trim));
    b.addEventListener("click", () => {
      bestShine.set({ speed, trim });
      for (const o of $("shine-plate").children) o.setAttribute("aria-pressed", String(o === b));
      const go = Object.assign(document.createElement("button"), { type: "button", className: "link", textContent: "Polish a shape with it" });
      go.addEventListener("click", () => { setFinish("shine"); location.hash = "burn"; });
      $("shine-pick").replaceChildren(`Saved: ${speed} mm/s, ${height}. `, go);
    });
    $("shine-plate").append(b);
  }));

  const place = () => pins.forEach((b, i) => { b.style.left = `${(corners[i].x / photo!.width) * 100}%`; b.style.top = `${(corners[i].y / photo!.height) * 100}%`; });
  const read = async () => {
    if (!photo) return;
    try { reading = await ask("photo", { photo: { width: photo.width, height: photo.height, data: photo.data }, corners }); report(); } catch (e) { reading = undefined; $("reading").hidden = true; say((e as Error).message, true); }
  };
  const report = () => {
    const r = reading!;
    $("reading").hidden = false;
    $("verdict").textContent = VERDICTS[r.verdict];
    $("swatches").replaceChildren(...r.patches.map((p) => {
      const li = document.createElement("li"), chip = document.createElement("span");
      chip.style.background = `rgb(${p.rgb.join()})`;
      li.append(chip, `${p.speed} mm/s`, Object.assign(document.createElement("small"), { textContent: `change ${p.deltaE.toFixed(0)}` }));
      return li;
    }));
    $("reading-notes").replaceChildren(...[`${r.distinct} clearly different shades.`, ...r.warnings].map((t) => Object.assign(document.createElement("li"), { textContent: t })));
    $<HTMLButtonElement>("use-profile").disabled = r.verdict === "none";
    say("");
  };
  const load = (p: ImageData, c: Point[], practiceShot: boolean) => {
    photo = p; corners = c; made = practiceShot;
    canvas.width = p.width; canvas.height = p.height;
    canvas.getContext("2d")!.putImageData(p, 0, 0);
    $("photo-box").hidden = false;
    $("photo-note").textContent = practiceShot ? "Practice photo, drawn by a computer. It is not a real print." : "Drag each pin to its corner of the plate.";
    place();
    void read();
  };
  fileBox($("photo-drop"), $<HTMLInputElement>("photo-file"), (f) => void readPictureFile(f).then((p) => {
    const { width: w, height: h } = p;
    load(p, [{ x: w * 0.1, y: h * 0.2 }, { x: w * 0.9, y: h * 0.2 }, { x: w * 0.9, y: h * 0.8 }, { x: w * 0.1, y: h * 0.8 }], false);
  }, (e: Error) => say(e.message, true)));
  $("photo-sample").addEventListener("click", () => void fetch(practice).then((r) => r.blob()).then(readPictureFile).then((p) => load(p, PRACTICE.map((q) => ({ ...q })), true), () => say("The practice photo could not be loaded.", true)));

  pins.forEach((b, i) => {
    const to = (x: number, y: number) => { corners[i] = { x: Math.min(photo!.width - 1, Math.max(0, x)), y: Math.min(photo!.height - 1, Math.max(0, y)) }; place(); };
    b.addEventListener("pointerdown", (e) => b.setPointerCapture(e.pointerId));
    b.addEventListener("pointermove", (e) => { if (!b.hasPointerCapture(e.pointerId)) return; const r = canvas.getBoundingClientRect(); to(((e.clientX - r.left) / r.width) * photo!.width, ((e.clientY - r.top) / r.height) * photo!.height); });
    b.addEventListener("pointerup", () => void read());
    b.addEventListener("keydown", (e) => {
      const k = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
      if (!k) return;
      e.preventDefault();
      const step = (e.shiftKey ? 20 : 4) * (photo!.width / 1200);
      to(corners[i].x + k[0] * step, corners[i].y + k[1] * step);
      void read();
    });
  });
  const named = () => toProfile(reading!, $<HTMLInputElement>("profile-name").value.trim() || (made ? "Practice photo" : "My wood filament"), temp(), 0.4, Number(document.querySelector<HTMLInputElement>("input[name=line]:checked")!.value));
  /** Takes over the shades of another plate. The brush height belongs to the printer it was measured on, so it stays behind. */
  const use = (p: unknown) => { const wrong = profileProblems(p); if (wrong.length) throw new Error(wrong[0]); const q = p as SavedProfile; profile.set({ ...q, trim: 0 }); say(`“${q.name}” is ready to use. “Burn a picture” now uses its shades.`); };
  $("use-profile").addEventListener("click", () => { profile.set(named()); say("Saved. “Burn a picture” now uses these shades."); });
  $("save-profile").addEventListener("click", () => save(JSON.stringify(named(), null, 2), "heatbrush-profile.json", "application/json"));
  $<HTMLInputElement>("load-profile").addEventListener("change", async (e) => {
    const f = (e.target as HTMLInputElement).files?.[0];
    if (!f) return;
    try { use(JSON.parse(await f.text())); } catch (err) { say(err instanceof SyntaxError ? "This file is not a HeatBrush profile." : (err as Error).message, true); }
  });
  void community($("community"), use);
}
