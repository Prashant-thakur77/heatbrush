/** Passes a picture made on another page to the burn page. It stays in this browser tab. */
const KEY = "heatbrush-picture";
export interface Handed { name: string; mode: "photo" | "line" | "drawing"; url: string }

export function hand(c: HTMLCanvasElement, name: string, mode: Handed["mode"]): void {
  sessionStorage.setItem(KEY, JSON.stringify({ name, mode, url: c.toDataURL("image/png") } satisfies Handed));
  location.href = "./burn?from=play";
}
export function handed(): Handed | undefined {
  try { const t = sessionStorage.getItem(KEY); return t ? (JSON.parse(t) as Handed) : undefined; } catch { return undefined; }
}
