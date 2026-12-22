import { readdirSync } from "node:fs";
import type { Plugin } from "vite";
import { defineConfig } from "vitest/config";
import { blocks } from "./src/site/blocks";
import { footer, head, header } from "./src/site/shell";

const pages = readdirSync(import.meta.dirname).filter((f) => f.endsWith(".html"));

/** Fills in the shared head, header and footer. */
const shell: Plugin = {
  name: "shell",
  transformIndexHtml: { order: "pre", handler: (html, { path }) => { const here = (path.split("/").pop() || "index.html").replace(".html", ""); return blocks(html).replace("<!--head-->", head(here)).replace("<!--header-->", header(here)).replace("<!--footer-->", footer(here)); } },
};

export default defineConfig({
  base: "./",
  plugins: [shell],
  build: { rollupOptions: { input: pages }, assetsInlineLimit: 2048 },
  test: { include: ["tests/**/*.test.ts"], testTimeout: 20_000 },
});
