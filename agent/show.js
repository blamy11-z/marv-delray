// One appearance, from the notes to one sound file with a known zero.
import { readFileSync } from "node:fs";
import { NIGHT } from "./night.js";
import { wear } from "./wear.js";
import { write } from "./script.js";
import { record, say } from "./voice.js";
import { bell, lay, seconds } from "./sound.js";
import { said } from "../web/js/words.js";

export const PLACES = JSON.parse(readFileSync(new URL("../data/places.json", import.meta.url), "utf8"));
export const ON_AIR = 10; // messages said live at one midnight; every message still gets its own recording
const COUNT = ["Ten.", "Nine.", "Eight.", "Seven.", "Six.", "Five.", "Four.", "Three.", "Two.", "One."];

/** The part that can be made ten minutes early: the script, and his voice for it. */
export async function prepare(n, { guests = [], diary = [], earlier = [], keep, ...o } = {}) {
  const m = NIGHT[n - 1], place = PLACES.find((p) => p.n === n), w = wear(m.at);
  const script = await write({ m, place, w, guests, diary, earlier }, o);
  const v = w.voice, [before, after, ...count] = await Promise.all([say(script.before, v, o), say(script.after, v, o), ...COUNT.map((c) => say(c, v, { ...o, keep }))]);
  return { m, w, script, sound: { before, after, count } };
}
/** The last part, made about a minute before midnight, when everybody who is coming has come. */
export async function finish({ m, w, script, sound }, { guests = [], voices, ...o } = {}) {
  const live = guests.filter((g) => !g.quiet).slice(0, ON_AIR), more = guests.length - live.length;
  const lines = await Promise.all(live.map((g) => voices?.get(g.id) ?? say(said(g), w.voice, o)));
  const pieces = [{ at: -11.2 - seconds(sound.before), sound: sound.before, text: script.before, kind: "before" }];
  sound.count.forEach((x, i) => pieces.push({ at: i - 10, sound: x, text: String(10 - i), kind: "count" }));
  pieces.push({ at: 0, sound: bell(), kind: "bell" }, { at: 0.75, sound: sound.after, text: script.after, kind: "after" });
  let t = 0.75 + seconds(sound.after) + 1; live.forEach((g, i) => { pieces.push({ at: t, sound: lines[i], text: said(g), kind: "message", id: g.id }); t += seconds(lines[i]) + 1.1; });
  const track = lay(pieces), rec = await record(track.sound), r2 = (v) => Math.round(v * 100) / 100;
  return {
    mp3: rec.mp3,
    show: { n: m.n, city: m.city, at: m.at, hour: w.hour, left: w.left, zero: r2(track.zero), seconds: rec.seconds, peaks: rec.peaks, before: script.before, after: script.after, diary: script.diary, model: script.model ?? null, spare: script.spare, log: script.log, more,
      parts: pieces.filter((p) => p.text).map((p) => ({ at: r2(track.zero + p.at), for: r2(seconds(p.sound)), kind: p.kind, text: p.text, ...(p.id ? { id: p.id } : {}) })) },
  };
}
