// What Marv says about a message. The page shows these lines and the agent speaks them, so there is one copy.
// The hours between two people are counted from their time zones, never by the model.
import { midnightOf } from "./midnights.js";

const N = "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty twenty-one twenty-two twenty-three twenty-four twenty-five twenty-six".split(" ");
/** 5.5 -> "five and a half hours" */
export function hours(d) {
  d = Math.abs(d);
  const whole = Math.floor(d), f = d - whole, part = f > 0.7 ? "three quarters" : f > 0.4 ? "a half" : f > 0.1 ? "a quarter" : "";
  if (!whole) return f > 0.7 ? "three quarters of an hour" : f > 0.4 ? "half an hour" : "a quarter of an hour";
  return part ? `${N[whole]} and ${part} hours` : `${N[whole]} hour${whole === 1 ? "" : "s"}`;
}
/** Hours between the sender's midnight and the other person's. Above zero: the sender is already in 2027. */
export const between = (g) => midnightOf(g.zone).h - midnightOf(g.fromZone ?? g.zone).h;
/** The words as they were typed, with a full stop if there was none. */
const quote = (w) => `“${w.trim().replace(/([^.!?…])$/, "$1.")}”`;
const ago = (ms) => {
  const h = Math.floor(ms / 3_600_000), d = Math.floor(h / 24);
  return d > 26 ? "a while" : d > 1 ? `${N[d]} days` : d === 1 ? "a whole day" : h > 0 ? hours(h) : "a few minutes";
};

/** What he answers when you hand him the message. `late`: that midnight has already happened. */
export function taken(g, { late = false } = {}) {
  const { from, who, city } = g;
  if (late) return from ? `Got it, ${from}. Midnight has been through ${city} already, so I’ll tell ${who} right now.` : `Got it, ${who}. Midnight has been through ${city} already, so this one is just for you.`;
  if (!from) return `Got it, ${who}. I’ll be there when midnight gets to ${city}. I’ll be easy to spot. I’m the jacket.`;
  const d = between(g);
  return d > 0 ? `Got it, ${from}. I’ll hold on to it for ${hours(d)}. ${who} hears it at midnight.` : `Got it, ${from}. ${who} hears it first thing, when midnight gets to ${city}.`;
}
/** What he says at that person's midnight, or later when they asked too late. */
export function said(g, { since = 0 } = {}) {
  const { from, who, city, word = "" } = g, late = since > 10 * 60_000;
  if (!from) return late ? `${who}. It has been 2027 in ${city} for ${ago(since)}, and nobody said your name. That’s fixed. Happy New Year.` : `${who}. I have your name right here. I have very little else. Happy New Year.`;
  const d = between(g);
  const where = late ? `It has been 2027 in ${city} for ${ago(since)}. ${from} thought you should hear this anyway.`
    : d > 0 ? `${from} has been in 2027 for ${hours(d)}. It’s fine so far.`
    : d < 0 ? `${from} is still in 2026, ${hours(d)} behind you, and couldn’t wait.`
    : `${from} is at this same midnight, thinking of you.`;
  return word.trim() ? `${who}. ${where} ${from} says: ${quote(word)}` : `${who}. ${where} No words, ${from} just wanted you to hear your name.`;
}
/** A typed heart is seen and not said. */
export const unheart = (t) => t.replace(/<3+(?!\d)/g, " ");
/**
 * The words as the voice gets them. Typographic quotes and hearts are for the eye: each leaves a gap behind and never glues two
 * halves together. The check reads the same output, so nothing can be spoken that it has not seen.
 */
export const spoken = (t) => unheart(t.replace(/“<3+”/g, "a heart")).replace(/[“”]/g, " ").replace(/’/g, "'").replace(/…/g, "...").replace(/\s+/g, " ").replace(/ (?=[.,!?])/g, "").trim();
