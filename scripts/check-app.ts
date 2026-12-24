import { createHash } from "node:crypto";
import { mkdirSync, readFileSync } from "node:fs";
import type { Page } from "playwright-core";
import { deltaE, rgbToLab, type RGB } from "../src/core/colour";
import { checkFile } from "../src/core/safety";
import { strToU8, unzipSync, zipSync } from "fflate";
import { checkRehearsal } from "../src/core/air";
import { rampColour } from "../src/core/heat";
import { launch, NAME, serve } from "./browser";

/** Made-up shades of a spool, only for these checks */
const SHADES = { kind: "heatbrush-profile", name: "My oak", temp: 300, pitch: 0.4, trim: 0.05, bare: rampColour(0), points: [[1, 44], [2, 21], [5, 6], [40, 0]].map(([speed, d]) => ({ speed, deltaE: d, rgb: rampColour(d) })) };

/** Opens every built page and uses the tool like a person would. Run `npm run build` first. Pictures go to out/app. */
const { url: root, server } = await serve();
const url = `${root}burn`;
// The camera check looks through a test pattern, not a real camera.
const browser = await launch(["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"]);
mkdirSync("out/app", { recursive: true });
let failed = 0;
const errors: string[] = [];
const step = async (name: string, f: () => Promise<unknown>) => { const t = Date.now(); try { await f(); console.log(`ok    ${name} (${Date.now() - t} ms)`); } catch (e) { failed++; console.log(`FAIL  ${name}: ${(e as Error).message.split("\n")[0]}`); } };
/** For steps that need a tool only Chrome has, like real finger moves. The feature itself is there in every browser. */
const chromeOnly = async (name: string, f: () => Promise<unknown>) => { if (NAME === "chrome") await step(name, f); else console.log(`skip  ${name} (the test needs Chrome)`); };
const expect = (ok: unknown, why: string) => { if (!ok) throw new Error(why); };
const ready = (p: Page) => p.locator("#download:not([disabled])").waitFor({ timeout: 20000 });
const text = (p: Page, id: string) => p.locator(id).innerText();
const plaque = readFileSync("tests/fixtures/plaque-70.gcode", "utf8");

/** A fresh visitor. The flows below share nothing, so they run side by side. */
async function visitor(): Promise<Page> {
  const context = await browser.newContext({ viewport: { width: 1366, height: 860 }, acceptDownloads: true });
  const page = await context.newPage();
  page.on("pageerror", (e) => errors.push(`${e.message} at ${page.url()}`));
  // Not faults: a page change overtaken by the next one, and WebKit refusing to load ahead without https, which this local server does not have.
  page.on("console", (m) => { if (m.type() === "error" && !/Skipped ViewTransition|Prefetch request denied: URL must be secure/.test(m.text())) errors.push(`${m.text()} ${m.location().url}`); });
  page.on("request", (r) => { if (!r.url().startsWith(root) && !r.url().startsWith("blob:")) errors.push(`outside request: ${r.url()}`); });
  return page;
}

async function pictures(): Promise<void> {
const page = await visitor();
await step("opens with a sample already burning", async () => { await page.goto(url); await ready(page); await page.waitForTimeout(2500); await page.screenshot({ path: "out/app/first.png" }); });
await step("download is a file the checker accepts, with the sliced file unchanged", async () => {
  const [d] = await Promise.all([page.waitForEvent("download"), page.click("#download")]);
  const r = checkFile(readFileSync((await d.path())!, "utf8"), plaque);
  expect(r.safe, JSON.stringify(r.findings.filter((f) => !f.ok)));
});
await step("slider goes back and forward", async () => {
  await page.locator("#seek").fill("300"); const a = await text(page, "#clock"); await page.locator("#seek").fill("1000");
  expect(/of .* moving at/.test(a) && /Finished/.test(await text(page, "#clock")), a);
  await page.screenshot({ path: "out/app/done.png", fullPage: true });
});
await step("a spot tells which line of the file makes its shade", async () => {
  const [d] = await Promise.all([page.waitForEvent("download"), page.click("#download")]), file = readFileSync((await d.path())!, "utf8").split("\n");
  await page.locator("#board").scrollIntoViewIfNeeded(); const r = (await page.locator("#board").boundingBox())!;
  await page.mouse.move(r.x + r.width / 2, r.y + r.height * 0.4); const said = await text(page, "#spot"), [, n, code] = /line ([\d,]+): (.*)/.exec(said) ?? [];
  expect(/^Shade \d+ of 100/.test(said) && code?.startsWith("G1 ") && file[Number(n.replace(/,/g, "")) - 1] === code, said);
  await page.mouse.move(2, 2); expect(await page.locator("#spot").isHidden(), "the card stays when the pointer has left");
  await page.focus("#board"); await page.keyboard.press("ArrowLeft"); await page.keyboard.press("ArrowUp"); expect(await page.locator("#spot").isVisible(), "the arrow keys pick no spot"); await page.keyboard.press("Escape"); expect(await page.locator("#spot").isHidden(), "Escape does not close it");
});
await step("the print record belongs to the file that downloads", async () => {
  const [d] = await Promise.all([page.waitForEvent("download"), page.click("#download")]), sum = createHash("sha256").update(readFileSync((await d.path())!)).digest("hex");
  await page.click("#record-box summary"); await page.locator("#record", { hasText: sum }).waitFor({ timeout: 5000 });
  const said = await text(page, "#record"); expect(said.includes(d.suggestedFilename()) && /15 of 15 passed/.test(said) && /as the slicer wrote it/.test(said), said); await page.click("#record-box summary");
});
await step("wanted and speed views", async () => {
  await page.locator(".switch").getByText("Speed", { exact: true }).click(); await page.screenshot({ path: "out/app/speed.png" });
  await page.getByText("Wanted", { exact: true }).click(); await page.screenshot({ path: "out/app/wanted.png" }); await page.getByText("Burned", { exact: true }).click();
  // The worst case has to be paler than the plain preview, say so in words, and go away again.
  const dark = () => page.locator("#board").evaluate((c: HTMLCanvasElement) => { const d = c.getContext("2d")!.getImageData(0, 0, c.width, c.height).data; let sum = 0, n = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200) { sum += d[i] + d[i + 1] + d[i + 2]; n++; } return sum / n / 3; });
  await page.locator("#seek").fill("1000"); const plain = await dark();
  await page.getByText("Worst case", { exact: true }).click(); const pale = await dark(); await page.screenshot({ path: "out/app/worst.png" });
  expect(pale > plain + 10 && await page.locator("#worst-note").isVisible(), `the worst case is ${pale.toFixed(0)} against ${plain.toFixed(0)}`);
  await page.getByText("Burned", { exact: true }).click(); expect(Math.abs(await dark() - plain) < 0.5 && await page.locator("#worst-note").isHidden(), "the plain preview did not come back");
});
await step("a typed name", async () => { await page.fill("#words", "Maya"); await page.click("#words-form button"); await page.waitForTimeout(300); await ready(page); expect(!(await page.locator("#oval").isChecked()), "the oval cuts the ends off a name"); await page.locator("#seek").fill("1000"); await page.screenshot({ path: "out/app/name.png" }); });
await step("the test plate link opens at the top, from any depth", async () => {
  await page.mouse.move(1000, 500); for (let i = 0; i < 5; i++) { await page.mouse.wheel(0, 500); await page.waitForTimeout(60); }
  await page.click('.note:not([hidden]) a[href="#test"]'); await page.waitForTimeout(700); expect((await page.evaluate(() => scrollY)) < 5, "the page stayed further down");
  await page.click('#tabs a[href="#burn"]'); await page.waitForTimeout(200);
});
await step("your own picture", async () => { await page.setInputFiles("#picture-file", "samples/hare.jpg"); await page.waitForTimeout(300); await ready(page); });
await step("an SVG drawing with hair-thin lines, no size and a script in it", async () => {
  const svg = (inside: string, more = "") => ({ name: "fish.svg", mimeType: "image/svg+xml", buffer: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" ${more}>${inside}</svg>`) });
  await page.setInputFiles("#picture-file", svg('<script>document.title = "changed"</script><image href="https://example.com/x.png" width="9" height="9"/><path d="M40 60 q20 -20 40 0 q-20 20 -40 0 l-12 -9 v18 z" fill="none" stroke="#000" stroke-width="0.1"/>', 'viewBox="0 0 210 297"'));
  await page.waitForTimeout(300); await ready(page); expect(await page.locator("#line").isChecked(), "a drawing opens as a photo"); await page.locator("#seek").fill("1000"); await page.screenshot({ path: "out/app/svg.png" });
  const [d] = await Promise.all([page.waitForEvent("download"), page.click("#download")]), r = checkFile(readFileSync((await d.path())!, "utf8"), plaque); expect(r.safe && r.contactMm > 300, `${r.contactMm} mm`);
  const before = errors.length;
  for (const [bad, why] of [[svg('<rect width="9" height="9"'), "could not be opened"], [svg("<g/>"), "how large it is"], [svg("<g/>", 'viewBox="0 0 9 9"'), "Nothing dark"]] as const) { await page.setInputFiles("#picture-file", bad); await page.getByText(why).waitFor({ timeout: 5000 }); }
  // The first of these is cut off on purpose, and Firefox notes that itself next to the message on the page.
  errors.push(...errors.splice(before).filter((e) => !/XML Parsing Error: not well-formed/.test(e)));
});
await step("a broken picture is refused with a reason", async () => { await page.setInputFiles("#picture-file", { name: "x.png", mimeType: "image/png", buffer: Buffer.from("nope") }); await page.getByText("could not be opened").waitFor(); });
}

/** Saves and opens projects like a person who comes back the next day. */
async function projects(): Promise<void> {
const page = await visitor(), get = async (id: string) => { const [d] = await Promise.all([page.waitForEvent("download"), page.click(id)]); return { name: d.suggestedFilename(), bytes: readFileSync((await d.path())!) }; };
const settle = async () => { await page.waitForTimeout(400); await ready(page); }, open = (name: string, buffer: Buffer) => page.setInputFiles("#project-file", { name, mimeType: "application/octet-stream", buffer });
const move = async (id: string, v: string) => page.locator(id).evaluate((e, x) => { (e as HTMLInputElement).value = x; e.dispatchEvent(new Event("input", { bubbles: true })); }, v);
await page.goto(url); await ready(page);
let photo: Buffer, project: Buffer;
await step("a saved project gives the same print file, byte for byte, in a fresh browser", async () => {
  await page.setInputFiles("#plate-file", "tests/fixtures/coaster-90-ironed.gcode"); await page.locator("#plate-name", { hasText: "coaster-90" }).waitFor(); await page.setInputFiles("#picture-file", "samples/hare.jpg"); await page.waitForTimeout(500);
  await page.evaluate((p) => localStorage.setItem("heatbrush-profile", p), JSON.stringify(SHADES)); await page.reload(); await ready(page); await page.locator("#source", { hasText: "My oak" }).waitFor();
  await page.setInputFiles("#plate-file", "tests/fixtures/coaster-90-ironed.gcode"); await page.locator("#plate-name", { hasText: "coaster-90" }).waitFor(); await page.setInputFiles("#picture-file", "samples/hare.jpg"); await page.waitForTimeout(500);
  for (const [id, v] of [["#size", "44"], ["#contrast", "25"], ["#slowest", "3"], ["#pitch", "0.5"], ["#left", "4"]]) await move(id, v); await settle();
  await page.locator("#project summary").click(); photo = (await get("#download")).bytes; const saved = await get("#project-save"); project = saved.bytes; expect(saved.name === "hare.heatbrush", saved.name);
  await page.evaluate(() => localStorage.clear()); await page.goto(`${root}how`); await page.goto(url); await ready(page); await page.locator("#project summary").click();
  await open("hare.heatbrush", project); await page.getByText("Opened hare.heatbrush.", { exact: true }).waitFor(); await settle();
  expect((await get("#download")).bytes.equals(photo), "the print file is another one"); expect((await get("#project-save")).bytes.equals(project), "the project is another one");
  expect((await text(page, "#source")).includes("from the opened project, “My oak"), await text(page, "#source")); await page.locator("#project").scrollIntoViewIfNeeded(); await page.screenshot({ path: "out/app/project.png" });
});
await step("its shades leave again and never replace your own", async () => { expect((await page.evaluate(() => localStorage.getItem("heatbrush-profile"))) === null, "stored"); await page.click("#forget"); await settle(); expect((await text(page, "#source")).includes("published lab data"), "source"); });
await step("a shiny plate with two pictures comes back too", async () => {
  await page.goto(`${root}how`); await page.goto(`${url}#finish=shine&colour=red&picture=heart&second=star`); await settle(); const was = (await get("#download")).bytes; await page.locator("#project summary").click(); const saved = (await get("#project-save")).bytes;
  await page.goto(`${root}how`); await page.goto(url); await ready(page); await page.locator("#project summary").click(); await open("heart.heatbrush", saved); await page.getByText("Opened heart.heatbrush.", { exact: true }).waitFor(); await settle();
  expect((await get("#download")).bytes.equals(was), "the print file is another one"); expect(await page.locator("body.shiny").count(), "it is not shiny"); expect(await page.locator('#paints [title="Red"][aria-pressed="true"]').count(), "the colour is another one");
});
await step("a broken project is refused and changes nothing", async () => {
  const before = (await get("#download")).bytes, hurt = Buffer.from(project); hurt[Math.floor(hurt.length / 2)] ^= 1;
  await open("hurt.heatbrush", hurt); await page.locator("#project-say", { hasText: "damaged" }).waitFor(); await open("dog.jpg", readFileSync("samples/dog.jpg")); await page.locator("#project-say", { hasText: "not a HeatBrush project" }).waitFor();
  await settle(); expect((await get("#download")).bytes.equals(before), "the bench changed");
});
await step("a 3MF that is not sliced says what to do in Orca", async () => { await page.setInputFiles("#plate-file", { name: "box.3mf", mimeType: "model/3mf", buffer: Buffer.from(zipSync({ "3D/3dmodel.model": strToU8("<model/>") })) }); await page.locator("#status", { hasText: "Slice plate" }).waitFor(); });
}

/** Keeps a copy of the site, then takes the server away. */
async function offline(): Promise<void> {
const own = await serve(), context = await browser.newContext({ viewport: { width: 1366, height: 860 }, acceptDownloads: true }), page = await context.newPage(); page.on("pageerror", (e) => errors.push(`offline: ${e.message}`));
await step("without any network, every page opens and the tool makes a file the checker accepts", async () => {
  await page.goto(`${own.url}guide#offline`); await page.locator("#offline-save", { hasText: "MB" }).click(); await page.getByText("opens in this browser without internet").waitFor({ timeout: 60000 }); await page.screenshot({ path: "out/app/offline.png" });
  // An older copy is replaced on the next visit, while there still is a connection.
  await page.evaluate(async () => { const [k] = (await caches.keys()).filter((n) => n.startsWith("heatbrush-copy-")), list = await (await caches.open(k)).match("/offline.json"); await (await caches.open("heatbrush-copy-old")).put("/offline.json", list!); await caches.delete(k); });
  await page.goto(`${own.url}how`); // Asked again and again, because waitForFunction does not wait for a promise.
  const renewed = () => page.evaluate(async () => { const k = (await caches.keys()).filter((n) => n.startsWith("heatbrush-copy-")); return k.length === 1 && k[0] !== "heatbrush-copy-old" && !!(await (await caches.open(k[0])).match("/offline.json")); });
  let fresh = false; for (let i = 0; i < 120 && !(fresh = await renewed()); i++) await page.waitForTimeout(500); expect(fresh, "the older copy was not replaced");
  own.server.closeAllConnections(); await new Promise((ok) => own.server.close(ok)); await context.setOffline(true);
  expect(await fetch(own.url).then(() => false, () => true), "the server still answers");
  for (const name of ["", "play", "how", "proof", "guide", "questions", "testers"]) { await page.goto(own.url + name); await page.locator("h1").first().waitFor(); expect(await page.evaluate(() => [...document.images].every((i) => !i.complete || i.naturalWidth > 0 || i.loading === "lazy")), `${name}: a picture is missing`); }
  // The Van Gogh was never looked at while there was a connection.
  await page.goto(`${own.url}burn`); await ready(page); await page.locator('#samples button[title="Van Gogh"]').click(); await page.waitForTimeout(500); await ready(page); await page.setInputFiles("#plate-file", "tests/fixtures/coaster-90-ironed.gcode"); await page.locator("#plate-name", { hasText: "coaster-90" }).waitFor(); await page.waitForTimeout(300); await ready(page);
  const take = async (what: string) => { const [d] = await Promise.all([page.waitForEvent("download"), page.click(what)]); return readFileSync((await d.path())!, "utf8"); };
  const r = checkFile(await take("#download"), readFileSync("tests/fixtures/coaster-90-ironed.gcode", "utf8")); expect(r.safe && r.contactMm > 1000, JSON.stringify(r.findings.filter((f) => !f.ok)));
  await page.locator("input[value=shine]").first().evaluate((e) => (e as HTMLElement).click()); await page.waitForTimeout(500); await ready(page); expect(checkFile(await take("#download")).safe, "shine");
  await page.goto(`${own.url}testers`); await page.locator(`#ready a[download][href^="${own.url}"], #ready a[download][href^="."], #ready a[download][href^="/"]`).first().waitFor(); expect(checkFile(await take("#ready a[download]")).safe, "ready file");
});
await context.close();
}

async function plates(): Promise<void> {
const page = await visitor();
await page.goto(url); await ready(page);
await step("your own sliced file", async () => { await page.setInputFiles("#plate-file", "tests/fixtures/coaster-90-ironed.gcode"); await page.locator("#plate-name", { hasText: "coaster-90" }).waitFor(); await ready(page); expect((await text(page, "#plate-name")).includes("coaster-90"), "name"); await page.locator("#seek").fill("1000"); await page.screenshot({ path: "out/app/coaster.png" }); });
await step("a file for another printer is refused with a reason", async () => { await page.setInputFiles("#plate-file", { name: "a.gcode", mimeType: "text/plain", buffer: Buffer.from(plaque.replaceAll("Snapmaker U1", "Other")) }); await page.getByText("not a Snapmaker U1 file").waitFor(); });
await step("burn by hand, then make a file from it", async () => {
  await page.locator("#tabs").getByRole("link", { name: "By hand" }).click();
  await page.locator("#hand-clock", { hasText: "Press on the wood" }).waitFor(); await page.waitForTimeout(300); // the wood is drawn before it takes a stroke
  const b = (await page.locator("#hand-board").boundingBox())!;
  await page.mouse.move(b.x + b.width * 0.3, b.y + b.height * 0.5); await page.mouse.down();
  for (let i = 0; i <= 40; i++) { await page.mouse.move(b.x + b.width * (0.3 + i * 0.01), b.y + b.height * (0.5 + 0.14 * Math.sin(i / 5))); await page.waitForTimeout(45); }
  await page.mouse.up(); await page.screenshot({ path: "out/app/hand.png" });
  await page.click("#hand-use"); await page.waitForTimeout(300); await ready(page); await page.locator("#seek").fill("1000"); await page.screenshot({ path: "out/app/hand-file.png" });
  expect((await text(page, "#plate-name")).includes("coaster-90"), "the hand page replaced the loaded file");
});
}

async function testPlate(): Promise<void> {
const page = await visitor();
await page.goto(url);
await step("test plate: file, practice photo, saved shades", async () => {
  await page.locator("#tabs").getByRole("link", { name: "Test plate" }).click();
  const [d] = await Promise.all([page.waitForEvent("download"), page.click("#test-sample")]);
  expect(checkFile(readFileSync((await d.path())!, "utf8"), readFileSync("tests/fixtures/test-plate.gcode", "utf8")).safe, "unsafe");
  await page.click("#photo-sample"); await page.getByText("step down clearly").waitFor(); await page.screenshot({ path: "out/app/test.png", fullPage: true });
  expect((await text(page, "#community")).includes("Empty so far"), "the empty list of shades does not say so");
  await page.locator(".pin").first().focus(); await page.keyboard.press("ArrowRight");
  await page.fill("#profile-name", "Oak"); await page.click("#use-profile");
  await page.locator("#tabs").getByRole("link", { name: "From a picture" }).click(); await ready(page); expect((await text(page, "#source")).includes("Oak"), "profile not used"); await page.click("#forget");
});
await step("test plate: shades from the shared list, good and bad", async () => {
  // The real list is empty, so this one is made up and lives only in this test.
  const c = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: "block" }), p = await c.newPage(), rgb = (k: number) => [194 - 120 * k, 167 - 115 * k, 125 - 90 * k].map(Math.round);
  const change: Record<number, number> = { 1: 0, 2: 0, 40: 0 }; for (const [v, k] of [[1, 1], [2, 0.5], [40, 0.05]] as const) change[v] = Math.round(deltaE(rgbToLab(rgb(k) as RGB), rgbToLab([194, 167, 125])) * 10) / 10;
  const made = { kind: "heatbrush-profile", name: "Test Oak", temp: 300, pitch: 0.4, trim: 0.05, bare: [194, 167, 125], points: [[1, 1], [2, 0.5], [40, 0.05]].map(([speed, k]) => ({ speed, deltaE: change[speed], rgb: rgb(k) })) };
  const row = (file: string, product: string) => ({ file, name: product, brand: "Test", product, colour: "Oak", temp: 300 });
  await c.route("**/profiles/*.json", (r) => r.fulfill({ json: r.request().url().endsWith("index.json") ? { kind: "heatbrush-profile-index", profiles: [row("good.json", "Oak <b>"), row("bad.json", "Broken"), row("../evil.json", "Outside")] } : r.request().url().endsWith("good.json") ? made : { ...made, temp: 900 } }));
  await p.goto(`${url}#test`); const pick = p.locator("#shades"); await pick.waitFor();
  expect((await pick.locator("option").allTextContents()).join("|") === "Test Oak <b>, Oak|Test Broken, Oak", "the list is wrong");
  await pick.selectOption("1"); await p.locator("#community button").click(); await p.getByText("temp: the brush heat").waitFor();
  await pick.selectOption("0"); await p.locator("#community button").click(); await p.getByText("“Test Oak” is ready").waitFor(); await p.locator("#community").screenshot({ path: "out/app/community.png" });
  expect(await p.evaluate(() => (JSON.parse(localStorage.getItem("heatbrush-profile") ?? "{}") as { trim?: number }).trim) === 0, "took over someone else's brush height"); await c.close();
});
}

async function phone(): Promise<void> {
await chromeOnly("a swipe over a slider or the stamp plate scrolls and changes nothing", async () => {
  const c = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: "reduce" }), p = await c.newPage(), touch = await c.newCDPSession(p);
  const swipe = async (id: string, rest = 0) => {
    // On a busy computer the finger can rest longer than asked. Past 350 ms that is a real press, so the swipe is made again.
    for (let go = 1; ; go++) {
      await p.locator(id).evaluate((e) => scrollTo({ top: e.getBoundingClientRect().top + scrollY - 400, behavior: "instant" })); await p.waitForTimeout(400);
      const b = (await p.locator(id).boundingBox())!, x = b.x + b.width * 0.25, y = b.y + Math.min(b.height / 2, 120), from = await p.evaluate(() => scrollY);
      await p.evaluate(() => { const w = window as unknown as { rested: number }; let t = 0; w.rested = 0; addEventListener("touchstart", () => { t = performance.now(); }, { once: true, capture: true, passive: true }); addEventListener("touchmove", () => { w.rested = performance.now() - t; }, { once: true, capture: true, passive: true }); });
      await touch.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] }); if (rest) await p.waitForTimeout(rest);
      await Promise.all([...Array.from({ length: 12 }, (_, i) => touch.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x, y: y - (i + 1) * 18 }] })), touch.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] })]);
      const moved = await p.waitForFunction((y) => scrollY - y > 60, from, { timeout: 3000 }).then(() => true, () => false), rested = Math.round(await p.evaluate(() => (window as unknown as { rested: number }).rested)); await p.waitForTimeout(400);
      if (moved) return; if (rested < 350 || go === 5) throw new Error(`${id} holds the page still after a rest of ${rested} ms`);
      if (id === "#stamp-plate") { await p.reload(); await p.waitForTimeout(900); await settled(); }
    }
  };
  const look = () => p.locator("#stamp-plate").evaluate((e) => (e as HTMLCanvasElement).toDataURL().length), settled = async () => { let a = await look(); for (let n = 0; n < 20; n++) { await p.waitForTimeout(400); const b = await look(); if (b === a) break; a = b; } return a; };
  await p.goto(url); await ready(p); const was = await p.inputValue("#size"); await swipe("#size"); expect((await p.inputValue("#size")) === was, "the width changed");
  await p.goto(`${root}play`); await p.waitForTimeout(900); const plain = await settled(); for (const rest of [0, 220]) { await swipe("#stamp-plate", rest); expect((await look()) === plain, `a swipe after ${rest} ms left a stamp`); } await c.close();
});
await step("phone width has no sideways scroll", async () => {
  const p = await browser.newPage({ viewport: { width: 375, height: 760 }, reducedMotion: "reduce" });
  for (const h of ["#burn", "#hand", "#test"]) { await p.goto(url + h); await p.waitForTimeout(900); const over = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); expect(over <= 0, `${h} ${over}px too wide`); }
  await p.goto(url + "#burn"); await p.reload(); await ready(p); await p.screenshot({ path: "out/app/phone.png", fullPage: true });
});
}

/** The three toys on the play page, and the way from a toy to a print file. */
async function toys(): Promise<void> {
const page = await visitor(); await page.goto(`${root}play`);
await step("shade game: five rounds and a score", async () => {
  for (let i = 0; i < 5; i++) { await page.waitForFunction(() => !(document.getElementById("shade-go") as HTMLButtonElement).disabled); await page.locator("#shade-speed").fill(String(20 + i * 12)); await page.click("#shade-go"); await page.waitForFunction((n) => !(document.getElementById("shade-round")!.textContent ?? "").startsWith(`Round ${n} of 5`), i + 1, { timeout: 9000 }); }
  await page.locator("#shade-end").waitFor(); const score = Number(await text(page, "#shade-score")); expect(score > 0 && score <= 100, `score ${score}`);
  await page.click("#shade-again"); expect(await text(page, "#shade-score") === "0", "a new game keeps the old score");
});
await (NAME === "webkit" ? chromeOnly : step)("mirror: camera on, held still, off again", async () => {
  await page.getByRole("button", { name: "Turn on the mirror" }).click(); await page.getByRole("button", { name: "Hold still" }).waitFor(); await page.waitForTimeout(400);
  await page.getByRole("button", { name: "Hold still" }).click(); await page.locator("#mirror").getByRole("button", { name: "Make a print file" }).waitFor(); await page.locator("#mirror-say", { hasText: "Done." }).waitFor();
});
await step("stamps become a print file the checker accepts", async () => {
  await page.locator("#inks button").nth(1).click(); await page.locator("#stamp-plate").focus();
  await page.keyboard.down("Space"); await page.waitForTimeout(500); await page.keyboard.up("Space"); await page.click("#stamp-use");
  await page.waitForURL(/burn\?from=play/); await ready(page); const [d] = await Promise.all([page.waitForEvent("download"), page.click("#download")]);
  const r = checkFile(readFileSync((await d.path())!, "utf8"), plaque); expect(r.safe, JSON.stringify(r.findings.filter((f) => !f.ok)));
  const [snap] = await Promise.all([page.waitForEvent("download"), page.click("#snap")]); expect(readFileSync((await snap.path())!).subarray(1, 4).toString() === "PNG", "no picture");
});
await step("a quick tap with a stamp is enough for a print file", async () => {
  await page.goto(`${root}play`); await page.locator('#inks button[aria-pressed="true"]').waitFor(); await page.locator("#stamp-plate").click(); await page.click("#stamp-use");
  await page.waitForURL(/burn\?from=play/); await ready(page); const [d] = await Promise.all([page.waitForEvent("download"), page.click("#download")]); expect(checkFile(readFileSync((await d.path())!, "utf8"), plaque).safe, "refused");
});
}

/** Any PLA: shapes that shine, six names in one file, the shine test and the ready files. */
async function shiny(): Promise<void> {
const page = await visitor(), plain = (n: string) => readFileSync(`tests/fixtures/${n}.gcode`, "utf8");
const got = async (click: string) => { const [d] = await Promise.all([page.waitForEvent("download"), page.click(click)]); return readFileSync((await d.path())!, "utf8"); };
await step("shine: a shape on any PLA", async () => {
  await page.goto(`${url}?finish=shine&picture=star`); await ready(page); await page.locator("#seek").fill("1000"); await page.waitForTimeout(300); await page.screenshot({ path: "out/app/shine.png" });
  const r = checkFile(await got("#download"), plain("pla-plaque-70")); expect(r.safe, JSON.stringify(r.findings.filter((f) => !f.ok))); expect((await text(page, "#fact-temp")).includes("220"), "not at print heat");
  await page.getByText("Wood PLA", { exact: false }).first().click(); await page.waitForTimeout(300); await ready(page); expect((await text(page, "#fact-temp")).includes("300"), "wood is not at 300");
});
await step("six names on six tags, one swap", async () => {
  await page.goto(`${url}?plate=tags&name=Maya,Leo,Zara,Sam,Ivy,Noor`); await ready(page); const out = await got("#download"), r = checkFile(out, plain("tags-60-x6"));
  expect(r.safe, JSON.stringify(r.findings.filter((f) => !f.ok))); expect(out.match(/^T3 A0/gm)?.length === 1, "more than one swap"); await page.locator("#seek").fill("1000"); await page.waitForTimeout(300); await page.screenshot({ path: "out/app/names.png" });
});
await step("shine test: file, best square, used by the next shape", async () => {
  await page.goto(`${url}#test`); const r = checkFile(await got("#shine-sample"), plain("pla-test-plate")); expect(r.safe, "unsafe");
  await page.locator("#shine-plate button").nth(6).click(); await page.getByRole("button", { name: "Polish a shape with it" }).click(); await ready(page); expect(await page.inputValue("#shine-speed") === "15", "the best speed is not used");
});
await step("two pictures in one plate, then a share link that opens the same one", async () => {
  const page = await visitor(), got = async (click: string) => { const [d] = await Promise.all([page.waitForEvent("download"), page.click(click)]); return readFileSync((await d.path())!, "utf8"); };
  await page.goto(`${url}?finish=shine&picture=heart&colour=blue`); await ready(page); const one = await got("#download");
  await page.locator("#seconds button").first().click(); await page.waitForTimeout(500); await ready(page); const two = await got("#download"), r = checkFile(two, plain("pla-plaque-70"));
  expect(r.safe, JSON.stringify(r.findings.filter((f) => !f.ok))); expect(two !== one && two.length > one.length, "the second picture is not in the file");
  // Only Chrome lets a test read what was copied. The others get a note pad in its place.
  if (NAME === "chrome") await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  else await page.evaluate(`{ let kept = ""; Object.defineProperty(navigator, "clipboard", { value: { writeText: async (t) => { kept = t; }, readText: async () => kept } }); }`);
  await page.click("#share"); await page.getByText("Link copied").waitFor();
  const shared = await page.evaluate(() => navigator.clipboard.readText()); expect(!shared.includes("?") && shared.includes("#"), `the link would reach the server: ${shared}`);
  const friend = await visitor(); await friend.goto(shared); await ready(friend); await friend.waitForTimeout(500); await ready(friend);
  const [d] = await Promise.all([friend.waitForEvent("download"), friend.click("#download")]); expect(readFileSync((await d.path())!, "utf8") === two, "the friend gets another file"); await friend.context().close(); await page.context().close();
});
await step("the old file is held back while a new picture loads, and comes back if that fails", async () => {
  // No offline copy here, it would answer before the failure does.
  const page = await (await browser.newContext({ serviceWorkers: "block" })).newPage(); await page.goto(`${url}?finish=shine&picture=heart`); await ready(page);
  let release = () => {}; const held = new Promise<void>((ok) => { release = ok; });
  await page.route((u) => /star.*\.png$/.test(u.pathname), async (r) => { await held; await r.abort(); });
  await page.locator('#seconds button[data-shape="Star"]').click(); await page.waitForTimeout(200); expect(await page.locator("#download").isDisabled(), "a tap would get the old file");
  release(); await ready(page); expect(/could not be loaded/.test(await text(page, "#status")), "no word about the failure"); await page.context().close();
});
await step("a QR code on wood", async () => {
  await page.goto(url); await ready(page); await page.fill("#qr", "https://heatbrush.prashantthakur.dev"); await page.locator("#qr-form button").click(); await page.waitForTimeout(500); await ready(page);
  expect(/enough/.test(await text(page, "#qr-note")), await text(page, "#qr-note")); const r = checkFile(await got("#download"), plaque); expect(r.safe, JSON.stringify(r.findings.filter((f) => !f.ok)));
  await page.locator("#size").fill("30"); await page.waitForTimeout(400); await ready(page); expect(/only/.test(await text(page, "#qr-note")), "no warning about a small code");
});
await step("the lamp on the home page swaps the two pictures", async () => {
  await page.goto(root); await page.waitForTimeout(1500); await page.locator("#two").evaluate((e) => scrollTo({ top: (e as HTMLElement).offsetTop, behavior: "instant" })); await page.waitForTimeout(1200);
  const b = (await page.locator("#two-stage").boundingBox())!, click = (x: number, y: number) => page.mouse.click(b.x + b.width * x, b.y + b.height * y);
  // The lamp glides to its place, and a slow computer takes longer over it.
  const shows = async (what: RegExp, why: string) => { for (let i = 0; i < 40; i++) { await page.waitForTimeout(200); if (what.test((await page.locator("#lamp").getAttribute("aria-valuetext")) ?? "")) return; } throw new Error(why); };
  await click(0.5, 0.05); await shows(/heart/, "no heart from the front"); await click(0.95, 0.5); await shows(/star/, "no star from the side");
  await page.locator("#lamp").focus(); await page.keyboard.press("PageUp"); await shows(/heart/, "the keys do not turn it");
});
await step("nine ready files download and pass", async () => {
  await page.goto(`${root}testers`); const links = page.locator("#ready .shelf a[download]"), n = await links.count(); expect(n === 9, `${n} files`);
  for (let i = 0; i < n; i++) { const r = await page.request.get(await links.nth(i).evaluate((a) => (a as HTMLAnchorElement).href)); const c = checkFile(await r.text()); expect(r.ok() && c.safe, `file ${i + 1}`); }
});
await step("the rehearsal and the two tests for any printer download, and the plate turns", async () => {
  await page.goto(`${root}testers`); await page.waitForFunction(() => ["lamp-file", "brown-file", "rehearsal-file"].every((id) => (document.getElementById(id) as HTMLAnchorElement).href.startsWith(location.origin)));
  const get = async (id: string) => { const [d] = await Promise.all([page.waitForEvent("download"), page.click(`#${id}`)]); return readFileSync((await d.path())!); };
  expect(checkRehearsal((await get("rehearsal-file")).toString("utf8"), readFileSync("tests/fixtures/pla-test-plate.gcode", "utf8")).length === 0, "rehearsal");
  for (const id of ["lamp-file", "brown-file"]) expect(Object.keys(unzipSync(await get(id))).includes("3D/3dmodel.model"), id);
  await page.click("#turn"); expect(await page.locator("#turn").evaluate((e) => e.classList.contains("turned")), "turn");
});
await step("the plate for all four heads moves its lamp, downloads and passes", async () => {
  await page.goto(`${root}how`); await page.waitForFunction(() => (document.getElementById("night-file") as HTMLAnchorElement).href.startsWith(location.origin));
  await page.locator("#night").scrollIntoViewIfNeeded(); const moon = async (lamp: string) => { await page.fill("#lamp", lamp); await page.waitForTimeout(1200); return page.locator("#night canvas").evaluate((c) => (c as HTMLCanvasElement).getContext("2d")!.getImageData(400, 190, 1, 1).data[2]); };
  const lit = await moon("72"), dark = await moon("5"); expect(lit > dark + 40, `moon ${lit} under the lamp, ${dark} away from it`);
  const [d] = await Promise.all([page.waitForEvent("download"), page.click("#night-file")]), c = checkFile(readFileSync((await d.path())!, "utf8")); expect(c.safe && c.contactMm > 500, "night file");
});
}

/** Every page opens, fits a phone, and links only to pages and headings that exist. */
async function pages(): Promise<void> {
const page = await visitor(); await page.setViewportSize({ width: 360, height: 780 });
const names = ["", "play", "how", "proof", "guide", "questions", "testers", "404"], links = new Set<string>();
for (const name of names) await step(`page: ${name || "home"}`, async () => {
  await page.goto(root + name); await page.waitForTimeout(400);
  const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth); expect(over <= 0, `${over}px too wide`);
  expect(await page.locator("h1").count() === 1, "needs one main heading");
  for (const l of await page.locator("a[href]").evaluateAll((all) => all.map((a) => (a as HTMLAnchorElement).href))) if (l.startsWith(root)) links.add(l);
});
await step("the film asks YouTube for nothing until its button is pressed, then opens on the page and closes again", async () => {
  // Its own visitor: the others count any request to another site as an error.
  const context = await browser.newContext(), page = await context.newPage(); let asked = 0; await page.route(/youtube|youtu\.be/, (r) => { asked++; return r.fulfill({ contentType: "text/html", body: "<p>player</p>" }); });
  await page.goto(root); await page.waitForTimeout(600); expect(asked === 0, "asked before the button was pressed");
  await page.click(".hero a[data-film]"); await page.locator(".film iframe").waitFor(); await page.waitForTimeout(300); expect(asked === 1, `asked ${asked} times`);
  await page.click(".film button"); await page.locator(".film").waitFor({ state: "detached", timeout: 5000 }); await context.close();
});
await step("the vote is offered only while it runs", async () => {
  for (const [day, open] of [["2026-12-24T23:58:00Z", false], ["2026-12-24T23:59:00Z", true], ["2027-01-03T23:58:00Z", true], ["2027-01-03T23:59:00Z", false]] as const) {
    const context = await browser.newContext({ viewport: { width: 360, height: 780 } }), p = await context.newPage(); await p.clock.setFixedTime(new Date(day)); await p.goto(root); await p.waitForTimeout(500);
    const seen = await p.locator("[data-vote]").evaluateAll((all) => all.map((e) => `${(e as HTMLElement).dataset.vote || "on"} ${(e as HTMLElement).offsetHeight > 0}`)); expect(seen.length === 3 && seen.every((s) => s === (s.startsWith("on") ? `on ${open}` : `off ${!open}`)), `${day}: ${seen.join(", ")}`);
    expect(await p.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), `${day}: too wide`); await context.close();
  }
});
await step("a page whose style or script failed to arrive tries again, twice at most", async () => {
  // Plain visitors: these failures are made on purpose, so they are not collected as page errors. No offline copy either, it would hide them.
  await Promise.all([[".css", 1], [".js", 1], [".css", 99], [".js", 99]].map(async ([kind, fails]) => {
    const context = await browser.newContext({ serviceWorkers: "block" }), p = await context.newPage(); let left = fails as number, opened = 0;
    p.on("request", (r) => { if (r.isNavigationRequest()) opened++; });
    await p.route((u) => u.pathname.includes("/assets/") && u.pathname.endsWith(kind as string), (r) => (left-- > 0 ? r.abort() : r.continue()));
    await p.goto(`${root}proof`, { waitUntil: "commit" }); const want = fails === 1 ? 2 : 3;
    for (let i = 0; i < 60 && opened < want; i++) await p.waitForTimeout(150);
    await p.waitForTimeout(1200); expect(opened === want, `${kind}, ${fails} failures: opened ${opened} times`);
    if (fails === 1) expect(await p.evaluate(() => getComputedStyle(document.querySelector("h1")!).fontFamily.includes("Archivo")), `${kind}: still not styled`);
    await context.close();
  }));
});
await step(`${links.size} links between pages`, async () => {
  const seen = new Map<string, string>();
  for (const l of links) {
    const [file, id] = l.split("#"); if (!seen.has(file)) { const r = await page.request.get(file); expect(r.ok(), `${l} is missing`); seen.set(file, await r.text()); }
    if (id && !/\/burn(\?|$)/.test(file)) expect(seen.get(file)!.includes(`id="${id}"`), `${l} has no such heading`);
  }
});
}

// All visitors at once in Chrome at home, two elsewhere, so none of them waits for the processor.
const visits = [toys, phone, pictures, pages, shiny, plates, testPlate, projects, offline].filter((v) => !process.env.ONLY || process.env.ONLY.split(",").includes(v.name));
await Promise.all(Array.from({ length: process.env.CI || NAME !== "chrome" ? 2 : visits.length }, async () => { for (let v = visits.shift(); v; v = visits.shift()) await v(); }));
if (errors.length) { failed++; console.log("FAIL  page errors:", [...new Set(errors)].join("\n")); }
await browser.close(); server.close();
console.log(failed ? `${failed} failed` : "All app checks passed.");
process.exit(failed ? 1 : 0);
