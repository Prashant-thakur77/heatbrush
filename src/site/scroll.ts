import Lenis from "lenis";
import { calm } from "../app/dom";

/** Eased wheel scrolling for a mouse. Touch and reduced motion keep the browser's own. */
let smooth: Lenis | undefined;
if (!calm() && matchMedia("(pointer: fine)").matches) smooth = new Lenis({ autoRaf: true, lerp: 0.115, wheelMultiplier: 1, anchors: true });
export const glide = (top: number) => { if (smooth) smooth.scrollTo(top, { duration: 1.4, easing: (t) => 1 - (1 - t) ** 4 }); else scrollTo({ top, behavior: calm() ? "auto" : "smooth" }); };
export const hold = (on: boolean) => { if (on) smooth?.stop(); else smooth?.start(); };
