// Show time: where in the night we are. The list of midnights itself is shared with the page.
import { NIGHT, START, END, HOURS, SEQUINS, EVERY } from "../web/js/midnights.js";
export * from "../web/js/midnights.js";

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const hoursAwake = (t) => clamp((t - START) / 3_600_000, 0, HOURS);
export const fallen = (t) => Math.floor(clamp((t - START) / EVERY, 0, SEQUINS));
export const mode = (t) => (t < START ? "before" : t <= END + 10 * 60_000 ? "live" : "after");
/** The midnight that comes next, or null when the night is over. */
export const next = (t) => NIGHT.find((m) => m.at > t) ?? null;
/** The midnight that has just happened, or null. */
export const last = (t) => NIGHT.findLast((m) => m.at <= t) ?? null;

/**
 * On the night the clock is the real one. In a rehearsal the same 26 hours run faster:
 * MARV_START is the real moment when the first midnight happens, MARV_SPEED how many times faster the clock runs.
 */
export function clock({ start, speed = 1, now = Date.now } = {}) {
  if (!start) return { now, real: (t) => t, rehearsal: false, speed: 1 };
  const s = Date.parse(start);
  if (Number.isNaN(s) || !(speed > 0)) throw new Error("MARV_START must be a date and MARV_SPEED a positive number");
  return { now: () => START + (now() - s) * speed, real: (t) => s + (t - START) / speed, rehearsal: true, speed };
}
