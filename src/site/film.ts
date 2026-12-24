import { hold } from "./scroll";

/** Opens the film on top of the page. The player is asked for only now, so nobody who does not press the button ever talks to YouTube. */
export const showFilm = (link: HTMLAnchorElement): void => {
  const id = new URL(link.href).pathname.slice(1), box = document.createElement("dialog"); box.className = "film"; box.setAttribute("aria-label", "The film");
  box.innerHTML = `<div class="film-top"><p><strong>The film.</strong> 3 minutes 18, with sound. Every plate in it is a preview.</p><button type="button" class="btn ghost small">Close</button></div>
<div class="film-view"><iframe src="https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0&playsinline=1" title="HeatBrush: the fourth head draws" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe></div>
<p class="film-end">Does it not play? <a href="${link.href}" target="_blank" rel="noopener">Watch it on YouTube</a></p>`;
  box.querySelector("button")!.addEventListener("click", () => box.close());
  box.addEventListener("click", (e) => { if (e.target === box) box.close(); });
  box.addEventListener("close", () => { box.remove(); hold(false); delete document.body.dataset.film; });
  document.body.append(box); document.body.dataset.film = "on"; hold(true); box.showModal();
};
