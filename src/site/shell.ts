/** The parts every page shares. Put in at build time, so pages work without scripts. */
import { VOTE } from "./vote";

/** Where the site lives. Link previews need the full address. */
export const SITE = "https://heatbrush.prashantthakur.dev";
export const REPO = "https://github.com/Prashant-thakur77/heatbrush";
export const FILM = "https://youtu.be/hQ-eu7Go4tc";

/** Each page has its own paint. */
export const PAGES = [
  { file: "burn", name: "Burn a picture", value: "8 samples", paint: "--petrol", on: "--pale" },
  { file: "play", name: "Play", value: "3 toys", paint: "--pink", on: "--ink" },
  { file: "how", name: "How it works", value: "5 steps", paint: "--yellow", on: "--ink" },
  { file: "proof", name: "Proof", value: "42 of 42", paint: "--green", on: "--pale" },
  { file: "guide", name: "Guide", value: "300 °C", paint: "--blue", on: "--pale" },
  { file: "questions", name: "Questions", value: "18", paint: "--fire", on: "--ink" },
  { file: "testers", name: "Own a U1?", value: "9 files", paint: "--wood", on: "--burn-ink" },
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

const TINT: Record<string, string> = { burn: "#fff0dc", play: "#ff93a9", how: "#ffb52e", proof: "#0b5f4c", guide: "#2350d8", questions: "#ff6236", testers: "#c2a77d" };
export const head = (here: string) => `<link rel="icon" href="./icon.svg" type="image/svg+xml">
<link rel="preload" href="./fonts/archivo.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="./fonts/hanken.woff2" as="font" type="font/woff2" crossorigin>
<link rel="manifest" href="./manifest.webmanifest"><link rel="apple-touch-icon" href="./icon-192.png">
<meta name="theme-color" content="${TINT[here] ?? "#0c3a40"}">
<style>:root { --tint: ${TINT[here] ?? "#0c3a40"}; } @media (prefers-reduced-motion: no-preference) { @view-transition { navigation: auto; } }</style>
<script>addEventListener("error", (e) => { const t = e.target; if (!(t instanceof HTMLLinkElement || t instanceof HTMLScriptElement) || document.readyState === "complete" || !navigator.onLine) return; try { const [n, at] = JSON.parse(sessionStorage.again || "[0,0]"), k = Date.now() - at > 30000 ? 0 : n; if (k < 2 && !window.again) { window.again = true; sessionStorage.again = JSON.stringify([k + 1, Date.now()]); setTimeout(() => location.reload(), 400 + 1100 * k); } } catch {} }, true);</script>
<script>addEventListener("pagereveal", (e) => { if (e.viewTransition) for (const p of ["ready", "finished"]) e.viewTransition[p].catch(() => {}); const n = window.navigation && navigation.activation; if (e.viewTransition && n && n.from && n.navigationType === "traverse" && n.entry.index < n.from.index) e.viewTransition.types.add("back"); });</script>
<script type="speculationrules">{"prerender":[{"where":{"and":[{"href_matches":"/*"},{"not":{"href_matches":"/*.*"}},{"not":{"href_matches":"/"}},{"not":{"href_matches":"/burn*"}}]},"eagerness":"moderate"}],"prefetch":[{"where":{"or":[{"href_matches":"/"},{"href_matches":"/burn*"}]},"eagerness":"moderate"}]}</script>
<meta property="og:type" content="website"><meta property="og:image" content="${SITE}/share.jpg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:site_name" content="HeatBrush"><meta name="twitter:card" content="summary_large_image">`;

const bars = "<i></i><i></i><i></i><i></i>";
export const header = (here: string) => `<a class="skip" href="#main">Skip to the page</a><i class="nib" aria-hidden="true"></i>
<header class="top"><a class="brand" href="./" aria-label="HeatBrush, home">${mark}${word}</a>
<nav aria-label="Pages">${PAGES.slice(1).map((p) => link(here, p.file, p.name)).join("")}</nav>
<button type="button" class="sound named" aria-pressed="false" aria-label="Sound" title="Turn the sound on or off">${bars}<span>Sound</span></button>
${link(here, "burn", "Burn a picture", "btn small")}
<button type="button" class="menu-open" aria-haspopup="dialog" aria-label="Open the menu"><i></i><i></i><i></i></button></header>
<dialog class="menu" aria-label="Menu"><div class="menu-top"><a class="brand" href="./" aria-label="HeatBrush, home">${mark}${word}</a><button type="button" class="sound" aria-pressed="false" aria-label="Sound" title="Sound">${bars}</button><button type="button" class="menu-shut btn ghost small">Close</button></div>
<nav aria-label="All pages">${PAGES.map((p, i) => `<a href="./${p.file}" style="--i:${i};--paint:var(${p.paint});--on:var(${p.on})"${here === p.file ? ' aria-current="page"' : ""}><span>${p.name}</span></a>`).join("")}</nav></dialog>`;

export const footer = (here: string) => `<footer class="foot on-paint on-fire">
<div class="foot-top"><p class="foot-line"><span>Three heads print. </span><span>The fourth one draws.</span></p>
<form class="words" id="board-form"><label for="board-word">Give it something to draw. Then move over the wood: where you linger, it burns.</label><div><input id="board-word" type="text" maxlength="12" autocomplete="off" placeholder="Your word"><button type="submit" class="btn">Draw it</button></div></form></div>
<div class="foot-rows"><canvas aria-hidden="true"></canvas></div>
<div class="foot-low"><div class="tray"><canvas class="yard" id="yard" aria-hidden="true"></canvas>
<div class="foot-live"><p id="yard-say" role="status">Since you opened this page, the brush would have drawn <strong id="drawn">0 mm</strong> of the portrait.</p><div><button type="button" class="btn ghost small" id="shake">Shake the coins</button><button type="button" class="btn small" id="hint-coin">Where are the others?</button></div></div></div>
<nav aria-label="Footer"><ul>${PAGES.map((p) => `<li style="--paint:var(${p.paint})">${link(here, p.file, `<span>${p.name}</span><i></i><b>${p.value}</b>`)}</li>`).join("")}</ul></nav></div>
<p class="foot-vote" data-vote hidden><a class="btn" href="${VOTE}">Vote for HeatBrush</a><span>The community vote runs until 3 January. You pick three projects.</span></p>
<div class="foot-end"><p><strong>Not printed yet.</strong> Every finished plate on this site is a preview.</p><p><a href="${FILM}" data-film>Film</a> &nbsp; <a href="${REPO}/blob/main/docs/README.md">Docs</a> &nbsp; <a href="${REPO}">Source code</a></p></div>
</footer>`;
