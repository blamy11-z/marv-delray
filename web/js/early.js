// What the visitor did before the scripts were here: where the page stood, and which button is already pressed.
const KEY = `marv.y ${location.pathname}`;
let place = 0, holding = false;
try { if (performance.getEntriesByType("navigation")[0]?.type !== "navigate") place = +sessionStorage.getItem(KEY) || 0; } catch {}

/** True after a reload or a way back to the middle of the page. Then everything above is built at once. */
export const returning = place > 0;
if (returning) {
  holding = true; const hold = () => { if (holding && Math.abs(scrollY - place) > 2) scrollTo({ top: place, behavior: "instant" }); };
  const o = new ResizeObserver(hold), leave = () => { holding = false; o.disconnect(); }; o.observe(document.body); setTimeout(leave, 15_000); // parts of the page arrive later and push it
  for (const e of ["wheel", "touchstart", "pointerdown", "keydown"]) addEventListener(e, leave, { once: true, passive: true });
}
addEventListener("pagehide", () => { try { sessionStorage.setItem(KEY, holding ? place : Math.round(scrollY)); } catch {} });

/** A press that came before the scripts does its work now. The page itself noted it, see the line in its head. */
export function catchUp() {
  const { early, pressed } = window; document.removeEventListener("click", early, true);
  if (pressed) { pressed.removeAttribute("aria-busy"); if (pressed.isConnected) pressed.click(); }
}
