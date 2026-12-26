// Runs one real midnight from the notes to the recording and keeps its log for the page.
// Run: node --env-file=<keys> scripts/example.js 31 [folder, "web" if there is none]
import { mkdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { PLACES, finish, prepare } from "../agent/show.js";
import { record, say } from "../agent/voice.js";
import { wear } from "../agent/wear.js";
import { NIGHT } from "../agent/night.js";
import { said } from "../web/js/words.js";
import { numbers } from "../agent/numbers.js";

/** The words in a draft that the check complained about, a place, a number or a copied line, so that the page can strike out only them. */
export function culprit(text, bad) {
  const place = /names (.+?), which/.exec(bad)?.[1]; if (place) return place;
  const run = /copies “(.+?)” from/.exec(bad)?.[1], flat = (s) => s.toLowerCase().replace(/[’']/g, "'").split(/[^\p{L}\p{N}']+/u).filter(Boolean).join(" ");
  if (run) { const w = text.split(" "); for (let i = 0; i < w.length; i++) for (let k = 1; i + k <= w.length; k++) if (flat(w.slice(i, i + k).join(" ")) === run) return w.slice(i, i + k).join(" ").replace(/[.,!?]$/, ""); }
  const v = +/number ([\d.]+)/.exec(bad)?.[1], w = text.split(" "); if (Number.isNaN(v)) return null;
  for (let k = 1; k < 6; k++) for (let i = 0; i + k <= w.length; i++) { const s = w.slice(i, i + k).join(" "); if (numbers(s).includes(v)) return s.replace(/[.,!?]$/, ""); }
  return null;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
const out = process.argv[3] ?? "web", n = +(process.argv[2] ?? 31), m = NIGHT[n - 1], w = wear(m.at);
const g = { id: "dana", who: "Dana", city: "Chicago", zone: "America/Chicago", from: "Sam", fromCity: "Tokyo", fromZone: "Asia/Tokyo", word: "Sorry about the lamp. Call me when you’re up." };
const diary = ["A sequin tried to slice my noodles. It lacked the proper form.", "A shoulder pad left during the bells. We did not speak."];
const t0 = Date.now(), p = await prepare(n, { guests: [g], diary, keep: "state/count" }), ready = (Date.now() - t0) / 1000, voices = new Map([[g.id, await say(said(g), w.voice, { name: g.who })]]);
const f = await finish(p, { guests: [g], voices }), r = await record(voices.get(g.id));
for (const d of ["sound", "data"]) mkdirSync(`${out}/${d}`, { recursive: true }); writeFileSync(`${out}/sound/midnight.mp3`, f.mp3); writeFileSync(`${out}/sound/dana.mp3`, r.mp3);
writeFileSync(`${out}/data/midnight.json`, JSON.stringify({ made: new Date().toISOString().slice(0, 10), ...f.show, log: f.show.log.map((l) => ({ ...l, wrong: l.before && l.bad.length ? culprit(l.before, l.bad[0]) : null })), ready: Math.round(ready), voice: w.voice, facts: PLACES.find((x) => x.n === n).facts.length, idea: PLACES.find((x) => x.n === n).idea, sound: "/sound/midnight.mp3", message: { ...g, text: said(g), seconds: r.seconds, peaks: r.peaks, sound: "/sound/dana.mp3" } }));
console.log(ready, f.show.model, f.show.seconds, JSON.stringify(f.show.log, null, 1), f.show.diary);
}
