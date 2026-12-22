import published from "../../science/published.json";
import fit from "../../science/fit.json";
import { deltaE, labToRgb, rgbToLab, type Lab, type RGB } from "./colour";

/**
 * Heat model. A point on the surface darkens with the heat dose it has had.
 *
 * dose = rate(T) x time in contact, summed over every pass that touches the point.
 * One pass through the middle of the nozzle at 1 mm/s and 340 C is dose 1.
 */
export const CONTACT = published.reheating.contactWidthMm;
const [[a1, b1], [a2, b2]] = published.reheating.terms;
const curve = (speed: number) => a1 * Math.exp(-b1 * speed) + a2 * Math.exp(-b2 * speed);
const FULL = curve(published.reheating.maxAtMmPerS);
const REF_K = published.reheating.temperatureC + 273.15;

/** How fast wood darkens at this temperature, compared with 340 C. */
export const rate = (tempC: number) => Math.exp(-fit.activationOverR * (1 / (tempC + 273.15) - 1 / REF_K));

export interface Profile {
  name: string;
  /** Largest colour change, Delta E, at shade 1 */
  maxDeltaE: number;
  /** Shade (0-1) for a heat dose */
  shade: (dose: number) => number;
  /** Heat dose needed for a shade */
  dose: (shade: number) => number;
  /** Colour of a shade */
  colour: (shade: number) => RGB;
  measured: boolean;
}

/** Shades of bare to burned wood, ordered by distance from bare wood. */
const ramp = (() => {
  const labs = published.colourByTemperature.points.map(([, r, g, b]) => rgbToLab([r, g, b]));
  const steps = labs.map((lab) => ({ d: deltaE(lab, labs[0]), lab })).sort((p, q) => p.d - q.d);
  const last = steps[steps.length - 1];
  const from = steps[steps.length - 5];
  // Past the darkest published colour we carry on in a straight line. That part is a guess, and the app says so.
  const k = (published.reheating.maxDeltaE - last.d) / (last.d - from.d);
  const beyond = last.lab.map((v, i) => v + (v - from.lab[i]) * k) as Lab;
  steps.push({ d: published.reheating.maxDeltaE, lab: [Math.max(4, beyond[0]), Math.max(2, beyond[1]), Math.max(2, beyond[2])] });
  return steps;
})();
export const DARKEST_PUBLISHED = ramp[ramp.length - 2].d;

export function rampColour(d: number): RGB {
  let i = 1;
  while (i < ramp.length - 1 && ramp[i].d < d) i++;
  const p = ramp[i - 1], q = ramp[i];
  const t = Math.min(1, Math.max(0, (d - p.d) / Math.max(1e-6, q.d - p.d)));
  return labToRgb(p.lab.map((v, n) => v + (q.lab[n] - v) * t) as Lab);
}

export const publishedProfile: Profile = {
  name: "Wood PLA (published data)",
  maxDeltaE: published.reheating.maxDeltaE,
  measured: false,
  shade: (dose) => (dose <= 0 ? 0 : dose >= 1 ? 1 : curve(1 / dose) / FULL),
  dose: (shade) => {
    if (shade <= 0) return 0;
    if (shade >= 1) return 1;
    let lo = 1, hi = 200;
    for (let i = 0; i < 50; i++) { const mid = (lo + hi) / 2; if (curve(mid) / FULL > shade) lo = mid; else hi = mid; }
    return 1 / hi;
  },
  colour: (shade) => rampColour(shade * published.reheating.maxDeltaE),
};

/** Average heat from overlapping rows, compared with one pass through the middle. */
export const overlapGain = (pitch: number) => ((Math.PI / 4) * CONTACT) / pitch;
