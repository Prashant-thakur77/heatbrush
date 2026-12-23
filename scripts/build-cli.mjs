import { build } from "esbuild";

await build({
  entryPoints: ["src/cli/main.ts"], bundle: true, platform: "node", format: "esm", target: "node20", outfile: process.argv[2] ?? "dist/cli/heatbrush.js", logLevel: "warning",
  banner: { js: '#!/usr/bin/env node\nimport { createRequire as nodeRequire } from "node:module";\nconst require = nodeRequire(import.meta.url);' },
});
