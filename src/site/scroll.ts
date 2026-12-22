import Lenis from "lenis";
import { calm } from "../app/dom";

/** Eased wheel scrolling for a mouse. Touch and reduced motion keep the browser's own. */
let smooth: Lenis | undefined;
const ease = (t: number) => (t < 0.5 ? 8 * t ** 4 : 1 - (-2 * t + 2) ** 4 / 2);
if (!calm() && matchMedia("(pointer: fine)").matches) smooth = new Lenis({ autoRaf: true, lerp: 0.085, wheelMultiplier: 1, anchors: { duration: 1.5, easing: ease } });
/** Slides to a place on the page. Far places get a little more time. */
export const glide = (top: number) => { if (smooth) smooth.scrollTo(top, { duration: Math.min(2.2, 1.1 + Math.abs(top - scrollY) / 9000), easing: ease }); else scrollTo({ top, behavior: calm() ? "auto" : "smooth" }); };
/** Goes there at once, and drops a slide that is still under way. */
export const jump = (top: number) => { if (smooth) smooth.scrollTo(top, { immediate: true, force: true }); scrollTo({ top, behavior: "instant" }); };
export const hold = (on: boolean) => { if (on) smooth?.stop(); else smooth?.start(); };
