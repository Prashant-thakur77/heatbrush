import "../site/site";
import { jump } from "../site/scroll";
import "./style.css";
import { startBurn } from "./burn";
import { startHand } from "./hand";
import { startTestPlate } from "./testplate";

const TABS = ["burn", "hand", "test"];
const showHand = startHand((tab) => { location.hash = tab; });

function open(): void {
  const want = location.hash.slice(1), tab = TABS.includes(want) ? want : "burn";
  for (const t of TABS) document.getElementById(t)!.hidden = t !== tab;
  for (const a of document.querySelectorAll<HTMLAnchorElement>("#tabs a")) if (a.hash === `#${tab}`) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
  if (tab === "hand") showHand();
}
addEventListener("hashchange", () => { if (location.hash.includes("=")) { location.reload(); return; } open(); jump(0); });
open();
startBurn();
startTestPlate();
// "Burn your own picture": on a phone the plate fills the screen, so go to the first choice under it.
if (location.hash) addEventListener("load", () => { if (location.hash === "#own" && innerWidth <= 900) document.querySelector(".finish")!.scrollIntoView({ block: "start" }); else jump(0); }, { once: true });
