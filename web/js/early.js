// The other half of the small script in the head of the page. The first half works before this file is here.

/** What arrived needs no kept place any more: it has its own height. */
export const here = (...blocks) => blocks.forEach((e) => e.removeAttribute("data-late"));

// How tall everything was and where the page stood, for the next reload in this tab.
addEventListener("pagehide", () => { try { sessionStorage.setItem(`marv.tall ${location.pathname}`, JSON.stringify([innerWidth, Object.fromEntries([...document.querySelectorAll("[data-tall]")].map((e) => [e.dataset.tall, e.offsetHeight])), Math.round(scrollY)])); } catch {} });
addEventListener("load", () => setTimeout(() => (history.scrollRestoration = "auto"))); // inside the page the browser finds the way back by itself

/** A press that came before the scripts does its work now. */
export function catchUp() {
  const { early, pressed } = window; document.removeEventListener("click", early, true);
  if (pressed) { pressed.removeAttribute("aria-busy"); if (pressed.isConnected) pressed.click(); }
}
