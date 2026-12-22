/** The parts every page shares. Put in at build time, so pages work without scripts. */
/** Where the site lives. Link previews need the full address. */
export const SITE = "https://heatbrush.prashantthakur.dev";
export const REPO = "https://github.com/Prashant-thakur77/heatbrush";

export const PAGES = [
  { file: "burn.html", name: "Burn a picture", value: "8 samples" },
  { file: "how.html", name: "How it works", value: "5 steps" },
  { file: "proof.html", name: "Proof", value: "34 of 34" },
  { file: "guide.html", name: "Guide", value: "300 °C" },
  { file: "questions.html", name: "Questions", value: "14" },
  { file: "testers.html", name: "Own a U1?", value: "10 min" },
] as const;

const rows = (() => {
  // The H: seven rows, thin at the top and thick at the bottom. The middle row runs on to the hot dot.
  const bar = (x: number, y: number, w: number, t: number, cut: number) => `M${x} ${y}L${x + cut} ${y - t / 2}H${x + w - cut}L${x + w} ${y}L${x + w - cut} ${y + t / 2}H${x + cut}Z`;
  return Array.from({ length: 7 }, (_, i) => {
    const y = 9 + i * 13.7, t = 4.5 + i * 1.3;
    return i === 3 ? `<path class="pass" d="${bar(0, y, 112, t, 6)}"/>` : `<path d="${bar(0, y, 36, t, 6)}${bar(64, y, 36, t, 6)}"/>`;
  }).join("");
})();
export const mark = `<svg class="mark" viewBox="0 0 132 100" aria-hidden="true"><g fill="currentColor">${rows}</g><circle class="hot" cx="122" cy="50.100" r="8.500"/></svg>`;
export const word = `<span class="word">${[..."HeatBrush"].map((c, i) => `<span style="--w:${900 - i * 85}">${c}</span>`).join("")}</span>`;

const link = (here: string, file: string, text: string, cls = "") => `<a href="./${file}"${cls && ` class="${cls}"`}${here === file ? ' aria-current="page"' : ""}>${text}</a>`;

export const head = `<link rel="icon" href="./icon.svg" type="image/svg+xml">
<link rel="preload" href="./fonts/archivo.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="./fonts/hanken.woff2" as="font" type="font/woff2" crossorigin>
<meta name="theme-color" content="#e4ebf1">
<meta property="og:type" content="website"><meta property="og:image" content="${SITE}/share.jpg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:site_name" content="HeatBrush"><meta name="twitter:card" content="summary_large_image">`;

export const header = (here: string) => `<a class="skip" href="#main">Skip to the page</a>
<header class="top"><a class="brand" href="./index.html" aria-label="HeatBrush, home">${mark}${word}</a>
<nav aria-label="Pages">${PAGES.slice(1, 5).map((p) => link(here, p.file, p.name)).join("")}</nav>
${link(here, "burn.html", "Burn a picture", "btn small")}
<button type="button" class="menu-open" aria-haspopup="dialog" aria-label="Open the menu"><i></i><i></i><i></i></button></header>
<dialog class="menu" aria-label="Menu"><div class="menu-top"><a class="brand" href="./index.html" aria-label="HeatBrush, home">${mark}${word}</a><button type="button" class="menu-shut btn ghost small">Close</button></div>
<nav aria-label="All pages">${PAGES.map((p) => `<a href="./${p.file}"${here === p.file ? ' aria-current="page"' : ""}><span>${p.name}</span></a>`).join("")}</nav></dialog>`;

export const footer = (here: string) => `<footer class="foot">
<p class="foot-line">Three heads print. The fourth one draws.</p>
<div class="foot-rows"><canvas aria-hidden="true"></canvas></div>
<div class="foot-live"><p>Since you opened this page, the brush would have drawn <strong id="drawn">0 mm</strong> of the portrait.</p><button type="button" class="btn ghost small" id="press">Run it again</button></div>
<nav aria-label="Footer"><ul>${PAGES.map((p) => `<li>${link(here, p.file, `<span>${p.name}</span><i></i><b>${p.value}</b>`)}</li>`).join("")}</ul></nav>
<div class="foot-end"><p><strong>Not printed yet.</strong> Every wood picture on this site is a preview drawn from a print file.</p><p><a href="${REPO}">Source code</a></p></div>
</footer>`;
