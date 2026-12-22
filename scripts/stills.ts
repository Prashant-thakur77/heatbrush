import { execFileSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import { launch, serve } from "./browser";

/** Photographs the built home page for the first picture people see and for link previews: tsx scripts/stills.ts, after a build. */
const { url, server } = await serve(), browser = await launch();
mkdirSync("out/site", { recursive: true });
const web = (from: string, to: string, crop: string[], q: string) => execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", from, ...crop, "-quality", q, to]);
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.goto(url); await page.locator("body.staged").waitFor(); await page.waitForTimeout(1100);
await page.addStyleTag({ content: "main > :not(.hero), .hero .say, .hint, .top, .foot { visibility: hidden !important } body, .hero { background: none !important }" });
await page.screenshot({ path: "out/site/hero.png", omitBackground: true });
// The plate sits in a square as wide as the page's still picture.
const side = Math.min(900 * 0.92, 1440 * 0.56), x = 1440 * 0.73 - side / 2, y = 900 * 0.53 - side / 2;
web("out/site/hero.png", "src/site/data/poster.webp", ["-vf", `crop=${side}:${side}:${x}:${y},scale=900:900`, "-c:v", "libwebp"], "76");
const share = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await share.goto(url); await share.locator("body.staged").waitFor(); await share.waitForTimeout(700);
await share.addStyleTag({ content: ".hint, .hero .acts, .hero .lead, .top nav, .top .btn { display: none !important } .hero h1 { font-size: 98px !important } .top .word { font-size: 40px } .top .mark { height: 46px } .hero .pin { padding-top: 90px !important }" });
await share.screenshot({ path: "public/share.jpg", type: "jpeg", quality: 84 });
await browser.close(); server.close();
