// One appearance, from the notes to one sound file with a known zero.
import { readFileSync } from "node:fs";
import { NIGHT } from "./night.js";
import { wear } from "./wear.js";
import { spare, write } from "./script.js";
import { breaths, clean, record, say } from "./voice.js";
import { bell, lay, seconds } from "./sound.js";
import { said } from "../web/js/words.js";

export const PLACES = JSON.parse(readFileSync(new URL("../data/places.json", import.meta.url), "utf8"));
export const ON_AIR = 10; // messages said live at one midnight; every message still gets its own recording
const COUNT = ["Ten.", "Nine.", "Eight.", "Seven.", "Six.", "Five.", "Four.", "Three.", "Two.", "One."];

/** The three things he says at every midnight. The numbers and the spare lines are kept as clean recordings in `keep`. */
const voiced = ({ before, after, spare }, v, { keep, ...o }) => { const k = { ...o, keep }, own = spare ? k : o; return Promise.all([say(before, v, own), say(after, v, own), ...COUNT.map((c) => say(c, v, k))]); };
/** Records the numbers and the spare lines of the whole night ahead of time, so that a silent voice service cannot stop the clock. */
export async function stock({ keep, log = () => {}, ...o }) {
  const texts = [...COUNT, ...NIGHT.flatMap((m) => { const s = spare({ m, w: wear(m.at) }); return [s.before, s.after].flatMap((t) => breaths(t, m.city)); })]; let have = 0;
  for (let i = 0; i < texts.length; i += 4) await Promise.all(texts.slice(i, i + 4).map((t) => clean(t, { ...o, keep }).then(() => have++, (e) => log(`${t.slice(0, 40)}: ${e.message.slice(0, 120)}`))));
  return { have, of: texts.length };
}

/** The answer, or an error when it does not come in time. What was asked goes on by itself. */
export function within(answer, ms) {
  let t; return Promise.race([answer, new Promise((_, no) => { t = setTimeout(() => no(new Error(`no answer in ${Math.round(ms / 1000)} s`)), ms); })]).finally(() => clearTimeout(t));
}

/**
 * The part that can be made ten minutes early: the script, and his voice for it. While there is `patience` left a silent voice is
 * asked again. After that he takes the spare lines, which are on the disk already.
 */
export async function prepare(n, { guests = [], diary = [], earlier = [], keep, ...o } = {}) {
  const m = NIGHT[n - 1], place = PLACES.find((p) => p.n === n), w = wear(m.at);
  const t0 = Date.now(), { patience = 0, pause = 8000, least = 15_000 } = o; let script = await write({ m, place, w, guests, diary, earlier }, o), sounds = null;
  while (!sounds) try { sounds = await within(voiced(script, w.voice, { ...o, keep, name: m.city }), script.spare ? 30_000 : Math.max(least, patience - (Date.now() - t0))); } catch (e) {
    if (Date.now() - t0 + pause < patience) { await new Promise((r) => setTimeout(r, pause)); continue; }
    if (script.spare) throw e;
    script = { ...spare({ m, w }), spare: true, log: [...script.log, { after: Math.round((Date.now() - t0) / 100) / 10, bad: [`the voice did not answer: ${String(e.message).slice(0, 120)}`] }] };
  }
  const [before, after, ...count] = sounds;
  return { m, w, script, sound: { before, after, count } };
}
/** The last part, made about a minute before midnight, when everybody who is coming has come. */
export async function finish({ m, w, script, sound }, { guests = [], voices, ...o } = {}) {
  // `voices` are the messages that were recorded in time. The others stay off the show and never hold up the countdown.
  const wish = guests.filter((g) => !g.quiet).slice(0, ON_AIR), got = await Promise.all(wish.map(async (g) => (voices ? voices.get(g.id) : say(said(g), w.voice, { ...o, name: g.who }).catch(() => null))));
  const live = wish.filter((_, i) => got[i]), lines = got.filter(Boolean), more = guests.length - live.length;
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
