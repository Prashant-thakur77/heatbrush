/** The community vote. Its lines are in every page and stay hidden until the vote opens, and again once it has closed. */
export const VOTE = "https://app.easypromosapp.com/gallery/3056330/428320/810719510";
const OPENS = Date.UTC(2026, 11, 24, 23, 59), CLOSES = Date.UTC(2027, 0, 3, 23, 59);
export const voting = (now = Date.now()) => now >= OPENS && now < CLOSES;
/** Marked `data-vote`: seen only while the vote runs. Marked `data-vote="off"`: gives up its place meanwhile. */
export const showVote = (now?: number) => { const open = voting(now); for (const el of document.querySelectorAll<HTMLElement>("[data-vote]")) el.hidden = (el.dataset.vote === "off") === open; };
