import { $, calm } from "../app/dom";
import { glide } from "./scroll";
import { place as placeOf } from "./places";

const NAMES: [string, string, number][] = [["pearl", "Girl with a Pearl Earring", 62.7], ["dog", "A good dog", 48.3], ["wave", "The Great Wave", 26.6], ["hare", "Young Hare", 37.7], ["mona", "Mona Lisa", 47.8], ["vangogh", "Van Gogh", 55.7], ["lincoln", "Abraham Lincoln", 45.7], ["earth", "Earth from the Moon", 90.2]];

/** Eight plates on a line. Scroll walks past them, and the clock runs to the time each one takes. */
export function startWalk(plates: Record<string, string>): void {
  const ch = $("pictures"), track = $("track"), strip = $("strip"), num = $("walk-min"), say = $("walk-say"), go = $<HTMLAnchorElement>("walk-go");
  const cards = NAMES.map(([k, name]) => { const d = document.createElement("div"); d.className = "card"; d.innerHTML = `<img src="${plates[`./data/${k}.webp`]}" width="440" height="440" alt="Preview: ${name} burned into wood" loading="lazy" decoding="sync">`; track.append(d); return d; });
  const stops = NAMES.map(([, name, min], i) => { const li = document.createElement("li"), b = document.createElement("button"); b.type = "button"; b.innerHTML = `<b>${min}</b><span>${name}</span>`; b.addEventListener("click", () => to(i)); li.append(b); strip.append(li); return b; });
  const spot = placeOf(ch), room = () => spot.tall - innerHeight * (innerWidth <= 900 ? 1.32 : 1.46), to = (i: number) => glide(spot.top + (i / (NAMES.length - 1)) * room());
  let at = -1, clock = NAMES[0][2], x = 0, raf = 0, last = 0, set = 0;
  const pick = (i: number) => { if (i === at) return; at = i; stops.forEach((s, n) => { if (n === i) s.setAttribute("aria-current", "true"); else s.removeAttribute("aria-current"); }); cards.forEach((c, n) => c.classList.toggle("now", n === i)); say.textContent = `minutes of brushing for ${NAMES[i][1]}. ${NAMES[i][2] > 55 ? "Dark pictures take longer, because dark is slow." : NAMES[i][2] < 30 ? "Pale and quick." : "At full size and darkness. Quick mode takes less than half."}`; go.href = `./burn?picture=${NAMES[i][0]}&size=full`; };
  const place = () => {
    const wide = innerWidth <= 900 ? Math.min(innerWidth * 0.62, innerHeight * (innerHeight < 720 ? 0.3 : 0.36)) : Math.min(innerWidth * 0.3, innerHeight * 0.52), gap = wide * 1.12;
    if (wide !== set) { set = wide; track.style.setProperty("--wide", `${wide}px`); }
    cards.forEach((c, i) => { const d = i - x, near = Math.max(0, 1 - Math.abs(d)); c.style.transform = `translate3d(${(d * gap).toFixed(1)}px, ${(Math.sin(i * 1.7 + 0.6) * wide * 0.09 * (1 - near)).toFixed(1)}px, 0) perspective(1400px) rotateY(${(Math.max(-1, Math.min(1, d)) * -34).toFixed(2)}deg) rotateZ(${(d * 2.2).toFixed(2)}deg) scale(${(0.72 + 0.28 * near).toFixed(3)})`; c.style.zIndex = String(10 - Math.round(Math.abs(d) * 2)); });
  };
  const frame = (now: number) => {
    const dt = Math.min(60, now - last); last = now;
    const want = Math.min(1, Math.max(0, (scrollY - spot.top) / Math.max(1, room()))) * (NAMES.length - 1); x = calm() ? Math.round(want) : x + (want - x) * (1 - Math.exp(-dt / 110));
    pick(Math.round(x)); const goal = NAMES[at][2]; clock = calm() ? goal : clock + (goal - clock) * (1 - Math.exp(-dt / 120)); const t = clock.toFixed(1); if (num.textContent !== t) num.textContent = t; place(); raf = requestAnimationFrame(frame);
  };
  new IntersectionObserver(([e]) => { cancelAnimationFrame(raf); if (e.isIntersecting) { last = performance.now(); raf = requestAnimationFrame(frame); } }).observe(ch);
  // The pictures load two screens early, so no plate walks in bare.
  const early = new IntersectionObserver(([e]) => { if (e.isIntersecting) { for (const c of cards) { const i = c.querySelector("img")!; i.loading = "eager"; void i.decode().catch(() => {}); } early.disconnect(); } }, { rootMargin: "200% 0px" }); early.observe(ch);
  // Swipe or drag sideways to walk.
  let from: { x: number; at: number } | undefined;
  track.addEventListener("pointerdown", (e) => { from = { x: e.clientX, at: Math.round(x) }; track.setPointerCapture(e.pointerId); });
  track.addEventListener("pointerup", (e) => { if (!from) return; const d = e.clientX - from.x; if (Math.abs(d) > 30) to(Math.max(0, Math.min(NAMES.length - 1, from.at - Math.sign(d) * Math.max(1, Math.round(Math.abs(d) / 260))))); else { const hit = document.elementsFromPoint(e.clientX, e.clientY).find((q) => q.closest(".card"))?.closest(".card"); if (hit) to(cards.indexOf(hit as HTMLDivElement)); } from = undefined; });
  track.addEventListener("pointercancel", () => { from = undefined; });
  pick(0); place();
}
