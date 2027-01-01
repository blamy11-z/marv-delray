// The show's own clock, taken from the server, so that a wrong clock on a phone changes nothing.
import { START, END } from "./midnights.js";

export const clock = { skew: 0, speed: 1, base: Date.now(), at: performance.now(), known: false };
/** Show time right now, in milliseconds. */
export const showTime = () => clock.base + (performance.now() - clock.at) * clock.speed;
/** Real milliseconds until a moment of the show. */
export const until = (at) => (at - showTime()) / clock.speed;
export function learn({ now, speed = 1 }, took = 0) { clock.base = now + took / 2 * speed; clock.at = performance.now(); clock.speed = speed; clock.known = true; }
/** Asks the server. A server that stays silent for 12 seconds is a broken line, not an endless wait. */
export async function ask(url, init) {
  const t = performance.now(), r = await fetch(url, { signal: AbortSignal.timeout?.(12_000), ...init }), j = await r.json().catch(() => null);
  if (!r.ok || !j) throw Object.assign(new Error(j?.say ?? "He can’t be reached right now."), { status: r.status });
  if (j.now) learn(j, performance.now() - t);
  return j;
}
export const modeNow = () => { const t = showTime(); return t < START ? "before" : t <= END + 600_000 ? "live" : "after"; };

/** Fills a .clock element with days, hours, minutes and seconds. */
export function put(box, ms) {
  const s = Math.max(0, Math.ceil(ms / 1000)), d = Math.floor(s / 86400), two = (n) => String(n).padStart(2, "0");
  const parts = d ? [[d, d === 1 ? "day" : "days"], [Math.floor(s % 86400 / 3600), "hours"], [two(Math.floor(s % 3600 / 60)), "min"]] : s >= 3600 ? [[Math.floor(s / 3600), "hours"], [two(Math.floor(s % 3600 / 60)), "min"], [two(s % 60), "sec"]] : s >= 60 ? [[Math.floor(s / 60), "min"], [two(s % 60), "sec"]] : [[s, "sec"]];
  if (box.children.length !== parts.length * 2) box.replaceChildren(...parts.flatMap(() => [document.createElement("span"), document.createElement("small")]));
  parts.forEach(([n, w], i) => { const a = box.children[i * 2], b = box.children[i * 2 + 1]; if (a.textContent !== String(n)) a.textContent = n; if (b.textContent !== w) b.textContent = w; });
}
export const localTime = (t) => new Date(t).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
