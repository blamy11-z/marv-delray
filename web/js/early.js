// The other half of the small script in the head of the page. The first half works before this file is here.

/** What arrived needs no kept place any more: it has its own height. */
export const here = (...blocks) => blocks.forEach((e) => e.removeAttribute("data-late"));

// How tall everything was and where the page stood, for the next reload in this tab.
const KEY = `marv.tall ${location.pathname}`;
let place = 0;
try { if (performance.getEntriesByType("navigation")[0]?.type !== "navigate") place = JSON.parse(sessionStorage.getItem(KEY))?.[2] ?? 0; } catch {}
if (place && !window.moved && Math.abs(scrollY - place) > 2) scrollTo({ top: place, behavior: "instant" }); // the browser does it by itself, but it forgets the place after two quick reloads
addEventListener("pagehide", () => { try { sessionStorage.setItem(KEY, JSON.stringify([innerWidth, Object.fromEntries([...document.querySelectorAll("[data-tall]")].map((e) => [e.dataset.tall, e.offsetHeight])), Math.round(window.moved ? scrollY : scrollY || place)])); } catch {} });

/** A press that came before the scripts does its work now. */
export function catchUp() {
  const { early, pressed } = window; document.removeEventListener("click", early, true);
  if (pressed) { pressed.removeAttribute("aria-busy"); if (pressed.isConnected) pressed.click(); }
}
