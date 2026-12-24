import { createServer, type Server } from "node:http";
import { readFileSync } from "node:fs";
import { extname, join, normalize } from "node:path";
import { chromium, firefox, webkit, type Browser } from "playwright-core";

const TYPES: Record<string, string> = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".jpg": "image/jpeg", ".webp": "image/webp", ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2", ".mp4": "video/mp4", ".webmanifest": "application/manifest+json" };

/** Serves the built site on a free port. */
export function serve(root = "dist"): Promise<{ url: string; server: Server }> {
  const server = createServer((q, r) => {
    let path = normalize(decodeURIComponent(new URL(q.url!, "http://x").pathname));
    if (path.endsWith("/")) path += "index.html"; else if (!extname(path)) path += ".html";
    try { const body = readFileSync(join(root, path)); r.writeHead(200, { "content-type": TYPES[extname(path)] ?? "text/plain" }); r.end(body); } catch { r.writeHead(404); r.end("Not found"); }
  });
  return new Promise((ok) => server.listen(0, "127.0.0.1", () => { const a = server.address(); ok({ server, url: `http://127.0.0.1:${typeof a === "object" && a ? a.port : 0}/` }); }));
}

/** The browser to try: chrome, firefox, or webkit, which is the engine inside Safari. */
export const NAME = process.env.BROWSER ?? "chrome";
/** Uses the Chrome that is installed. The other two come from `npx playwright-core install firefox webkit`. BROWSER_PATH picks a certain copy. */
export const launch = (args: string[] = []): Promise<Browser> => {
  const at = process.env.BROWSER_PATH ? { executablePath: process.env.BROWSER_PATH } : {};
  if (NAME === "firefox") return firefox.launch({ ...at, firefoxUserPrefs: { "media.navigator.streams.fake": true, "media.navigator.permission.disabled": true } });
  if (NAME === "webkit") return webkit.launch(at);
  return chromium.launch({ args, channel: "chrome", ...at });
};
