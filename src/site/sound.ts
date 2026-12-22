/** Every sound is made here, from noise and a few tones. Off until someone turns it on. */
const KEY = "heatbrush-sound";
let on = false, ctx: AudioContext | undefined, noise: AudioBuffer, air: { gain: GainNode; band: BiquadFilterNode } | undefined;
try { on = localStorage.getItem(KEY) === "1"; } catch { /* private window */ }

function wake(): AudioContext {
  if (!ctx) {
    ctx = new AudioContext(); noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}
export const isOn = () => on;
export function turn(to: boolean): void {
  on = to; try { localStorage.setItem(KEY, to ? "1" : "0"); } catch { /* private window */ }
  if (to) { wake(); clack(0.7); } else hiss(0);
}

/** Wood knocking on wood. */
export function clack(strength: number, pitch = 1): void {
  if (!on || strength < 0.04) return;
  const c = wake(), t = c.currentTime, g = c.createGain(), o = c.createOscillator(), n = c.createBufferSource(), b = c.createBiquadFilter(), ng = c.createGain();
  const loud = Math.min(0.32, strength * 0.3), tone = (320 + Math.random() * 90) * pitch;
  o.type = "triangle"; o.frequency.setValueAtTime(tone * 1.5, t); o.frequency.exponentialRampToValueAtTime(tone, t + 0.02);
  g.gain.setValueAtTime(loud, t); g.gain.exponentialRampToValueAtTime(0.0005, t + 0.11);
  n.buffer = noise; b.type = "bandpass"; b.frequency.value = 1900 * pitch; b.Q.value = 1.4; ng.gain.setValueAtTime(loud * 0.8, t); ng.gain.exponentialRampToValueAtTime(0.0005, t + 0.035);
  o.connect(g).connect(c.destination); n.connect(b).connect(ng).connect(c.destination);
  o.start(t); o.stop(t + 0.12); n.start(t, Math.random() * 0.8); n.stop(t + 0.05);
}

/** The hot tip on wood: louder with pressure, lower when slow. */
export function hiss(level: number, speed = 0.5): void {
  if (!on && !air) return;
  if (!air) {
    if (level <= 0) return;
    const c = wake(), n = c.createBufferSource(); n.buffer = noise; n.loop = true;
    air = { gain: c.createGain(), band: c.createBiquadFilter() }; air.band.type = "bandpass"; air.band.Q.value = 0.7; air.gain.gain.value = 0;
    n.connect(air.band).connect(air.gain).connect(c.destination); n.start();
  }
  air.gain.gain.setTargetAtTime(on ? level * 0.09 : 0, ctx!.currentTime, 0.05); air.band.frequency.setTargetAtTime(1500 + speed * 4200, ctx!.currentTime, 0.06);
}

/** Three wooden bars, going up: something was found. */
export function found(): void { [1, 1.34, 1.78].forEach((p, i) => setTimeout(() => clack(0.8, p), i * 110)); }
