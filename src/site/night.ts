import { calm } from "../app/dom";
import { paintGloss } from "../core/gloss";
import type { Grid } from "../core/grid";
import polishUrl from "./data/night-polish.webp?url";
import hillsUrl from "./data/night-hills.webp?url";

const SKY: [number, number, number] = [30, 44, 104];

/** The plate for all four heads under a lamp: it follows the slider or the pointer, and wanders until someone takes it. */
export function startNight(): void {
  const box = document.getElementById("night")!, slider = document.getElementById("lamp") as HTMLInputElement, c = box.querySelector("canvas")!, g = c.getContext("2d")!, N = c.width;
  const mask: Grid = { w: N, h: N, x0: 0, y0: 0, cell: 70 / N, data: new Float32Array(N * N) }, cover = new Float32Array(N * N), image = new ImageData(N, N), sky = document.createElement("canvas"); sky.width = sky.height = N;
  let hills: HTMLImageElement | undefined, raf = 0, last = 0, taken = calm(), want = { x: 0.72, y: 0.7 }; const light = { ...want };
  const show = () => { if (!hills) return; paintGloss(image.data, mask, cover, SKY, light); sky.getContext("2d")!.putImageData(image, 0, 0); g.clearRect(0, 0, N, N); g.drawImage(sky, 0, 0); g.drawImage(hills, 0, 0, N, N); };
  const frame = (now: number) => {
    const k = 1 - Math.exp(-Math.min(60, now - last) / 140); last = now;
    if (!taken) { want = { x: 0.5 - 0.42 * Math.cos(now / 1700), y: 0.7 }; slider.value = String(Math.round(want.x * 100)); }
    light.x += (want.x - light.x) * k; light.y += (want.y - light.y) * k; show(); raf = requestAnimationFrame(frame);
  };
  const move = (x: number, y = 0.7) => { taken = true; want = { x, y }; if (calm()) { Object.assign(light, want); show(); } };
  slider.addEventListener("input", () => move(Number(slider.value) / 100));
  box.addEventListener("pointermove", (e) => { const r = box.getBoundingClientRect(), x = (e.clientX - r.left) / r.width; slider.value = String(Math.round(x * 100)); move(x, 1 - (e.clientY - r.top) / r.height); });
  const load = async () => {
    const [polish, over] = await Promise.all([polishUrl, hillsUrl].map(async (src) => { const i = new Image(); i.src = src; await i.decode(); return i; }));
    const q = sky.getContext("2d", { willReadFrequently: true })!; q.drawImage(polish, 0, 0, N, N); const d = q.getImageData(0, 0, N, N).data;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const o = (y * N + x) * 4, n = (N - 1 - y) * N + x; cover[n] = d[o] / 255; mask.data[n] = d[o + 3] > 0 ? 1 : 0; }
    hills = over; show();
  };
  // The pictures wait until the plate is near, and nothing moves while it is off screen.
  const near = new IntersectionObserver(([e]) => { if (e.isIntersecting) { near.disconnect(); load().catch(() => { /* the still picture stays */ }); } }, { rootMargin: "100% 0px" }); near.observe(box);
  new IntersectionObserver(([e]) => { cancelAnimationFrame(raf); raf = 0; if (e.isIntersecting && !calm()) { last = performance.now(); raf = requestAnimationFrame(frame); } }).observe(box);
}
