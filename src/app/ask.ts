import type { Answer, Ask, BreakResult, BurnResult, PlateInfo } from "./worker";
import type { Reading } from "../core/calibrate";

type Kinds = { sliced: PlateInfo; burn: BurnResult; "test-plate": BurnResult; photo: Reading; break: BreakResult };
type Body<K extends Ask["kind"]> = Omit<Extract<Ask, { kind: K }>, "id" | "kind">;

let worker: Worker | undefined;
let next = 1;
const waiting = new Map<number, { resolve: (v: never) => void; reject: (e: Error) => void }>();

/** Runs the heavy maths off the page so sliders stay smooth. */
export function ask<K extends Ask["kind"]>(kind: K, body: Body<K>): Promise<Kinds[K]> {
  if (!worker) {
    worker = new Worker(new URL("./worker.ts", import.meta.url), { type: "module" });
    worker.onmessage = (e: MessageEvent<Answer>) => {
      const w = waiting.get(e.data.id);
      waiting.delete(e.data.id);
      if (!w) return;
      if (e.data.ok) w.resolve(e.data.value as never); else w.reject(new Error(e.data.message));
    };
    worker.onerror = () => { for (const w of waiting.values()) w.reject(new Error("Something went wrong in the browser. Reload the page and try again.")); waiting.clear(); worker = undefined; };
  }
  const id = next++;
  return new Promise((resolve, reject) => { waiting.set(id, { resolve, reject }); worker!.postMessage({ id, kind, ...body }); });
}
