/** Where a part of the page sits, measured once and again only when the page changes size. Asking the browser on every frame makes it lay the page out twice. */
export interface Place { top: number; tall: number }
const known = new Map<HTMLElement, Place>();
const read = (el: HTMLElement, p: Place) => { const r = el.getBoundingClientRect(); p.top = r.top + scrollY; p.tall = r.height; };
const again = () => { for (const [el, p] of known) read(el, p); };
const watch = new ResizeObserver(again); watch.observe(document.body);
export function place(el: HTMLElement): Place {
  let p = known.get(el);
  if (!p) { p = { top: 0, tall: 0 }; known.set(el, p); read(el, p); watch.observe(el); }
  return p;
}
