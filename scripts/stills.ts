import { execFileSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import { launch, serve } from "./browser";

/** Photographs the built home page for the first picture people see and for link previews: tsx scripts/stills.ts, after a build. */
const { url, server } = await serve(), browser = await launch();
mkdirSync("out/site", { recursive: true });
const shoot = async (width: number, height: number, name: string, hide: string, to: string) => {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: width < 500 ? 2 : 1, isMobile: width < 500 });
  await page.goto(url); await page.locator("body.staged").waitFor();
  await page.addStyleTag({ content: `.hint, .heat-scale, .toast, .sound { display: none !important } ${hide}` }); await page.waitForTimeout(4200);
  await page.screenshot({ path: `out/site/${name}.png` }); await page.close();
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", `out/site/${name}.png`, ...(to.endsWith("webp") ? ["-c:v", "libwebp", "-quality", "66"] : ["-q:v", "4"]), to]);
};
const bare = "main > :not(.hero), .hero .pin, .top, .foot { visibility: hidden !important } .hero .pin::after { display: none !important }";
await Promise.all([
  shoot(1440, 900, "wide", bare, "src/site/data/poster.webp"), shoot(390, 844, "tall", bare, "src/site/data/poster-tall.webp"),
  shoot(1200, 630, "share", ".hero .acts, .hero .lead, .hero .offer, .top nav, .top .btn { display: none !important } .hero h1 { font-size: 92px !important } .top .word { font-size: 40px } .top .mark { height: 46px } .hero .pin { padding-top: 90px !important }", "public/share.jpg"),
]);
await browser.close(); server.close();
