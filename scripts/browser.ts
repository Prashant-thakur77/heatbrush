import { createServer, type Server } from "node:http";
import { readFileSync } from "node:fs";
import { extname, join, normalize } from "node:path";
import { chromium, type Browser } from "playwright-core";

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

/** Uses the Chrome that is installed, or the one named in CHROME. */
export const launch = (args: string[] = []): Promise<Browser> => chromium.launch({ args, ...(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: "chrome" }) });
