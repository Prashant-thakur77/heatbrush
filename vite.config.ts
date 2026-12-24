import { createHash } from "node:crypto";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import type { Plugin } from "vite";
import { defineConfig } from "vitest/config";
import { blocks } from "./src/site/blocks";
import { FILM, footer, head, header } from "./src/site/shell";
import { VOTE } from "./src/site/vote";

const pages = readdirSync(import.meta.dirname).filter((f) => f.endsWith(".html"));

/** Fills in the shared head, header and footer. */
const shell: Plugin = {
  name: "shell",
  transformIndexHtml: { order: "pre", handler: (html, { path }) => { const here = (path.split("/").pop() || "index.html").replace(".html", ""); return blocks(html).replace("<!--head-->", head(here)).replace("<!--header-->", header(here)).replace("<!--footer-->", footer(here)).replaceAll("%FILM%", FILM).replaceAll("%VOTE%", VOTE); } },
};

/** Puts the shared shade profiles next to the pages, so the tool can load them. In development they are served from the folder itself. */
const shades: Plugin = {
  name: "shades", apply: "build",
  generateBundle() { const dir = `${import.meta.dirname}/profiles/`; for (const f of readdirSync(dir)) if (f.endsWith(".json")) this.emitFile({ type: "asset", fileName: `profiles/${f}`, source: readFileSync(dir + f, "utf8") }); },
};

/** Lists every file of the finished site, so a visitor can keep all of it for use without internet. */
const copyList: Plugin = {
  name: "copy-list", apply: "build", enforce: "post",
  closeBundle() {
    const dist = `${import.meta.dirname}/dist/`, files = readdirSync(dist, { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => `${f.parentPath}/${f.name}`.replace(/\/+/g, "/").slice(dist.length)).filter((f) => !/^(cli\/|\.|_headers|_redirects|404\.html|sw\.js|offline\.json|share\.jpg)/.test(f)).sort();
    const hash = createHash("sha256"); let bytes = 0;
    for (const f of files) { const b = readFileSync(dist + f); hash.update(f).update(b); bytes += b.length; }
    writeFileSync(`${dist}offline.json`, JSON.stringify({ build: hash.digest("hex").slice(0, 16), bytes, files: files.map((f) => `/${f.replace(/(^|\/)index\.html$|\.html$/, "$1")}`) }));
  },
};

export default defineConfig({
  base: "./",
  plugins: [shell, shades, copyList],
  build: { rollupOptions: { input: pages }, assetsInlineLimit: 2048 },
  test: { include: ["tests/**/*.test.ts"], testTimeout: 20_000 },
});
