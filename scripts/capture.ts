import { mkdirSync, writeFileSync } from "node:fs";
import { launch, serve } from "./browser";

/** Saves frames of the sample burn from the built app: tsx scripts/capture.ts [frames] [size] */
const frames = Number(process.argv[2] ?? 40), size = Number(process.argv[3] ?? 480);
const { url, server } = await serve();
const browser = await launch();
const page = await browser.newPage({ reducedMotion: "reduce" });
await page.goto(new URL("burn.html", url).href);
await page.locator("#download:not([disabled])").waitFor();
mkdirSync("out/frames", { recursive: true });
for (let i = 0; i <= frames; i++) {
  const png = await page.evaluate(([v, s]) => {
    const seek = document.getElementById("seek") as HTMLInputElement;
    seek.value = String(v); seek.dispatchEvent(new Event("input"));
    const from = document.getElementById("board") as HTMLCanvasElement, c = document.createElement("canvas");
    c.width = c.height = s;
    const g = c.getContext("2d")!;
    g.fillStyle = "#2b2521"; g.fillRect(0, 0, s, s); g.drawImage(from, 0, 0, s, s);
    return c.toDataURL("image/png").split(",")[1];
  }, [Math.round((i / frames) * 1000), size] as const);
  writeFileSync(`out/frames/${String(i).padStart(3, "0")}.png`, Buffer.from(png, "base64"));
}
await browser.close(); server.close();
