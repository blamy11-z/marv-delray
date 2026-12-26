// The same line at five hours of the night, for the page. Run: node --env-file=<keys> scripts/hours.js
import { writeFileSync } from "node:fs";
import { NIGHT } from "../agent/night.js";
import { wear } from "../agent/wear.js";
import { record, say } from "../agent/voice.js";

const LINE = "Good evening. I’m Marv Delray. This is the jacket.", clean = new Map(), out = [];
for (const h of [0, 5, 13, 19, 26]) {
  const m = NIGHT.reduce((a, b) => (Math.abs(b.h - h) < Math.abs(a.h - h) ? b : a)), w = wear(m.at), r = await record(await say(LINE, w.voice, { keep: "state/count" }));
  writeFileSync(new URL(`../web/sound/hour-${h}.mp3`, import.meta.url), r.mp3);
  out.push({ h, n: m.n, city: m.city, left: w.left, seconds: r.seconds, peaks: r.peaks, sound: `/sound/hour-${h}.mp3` }); console.log(h, m.city, w.left, w.voice, r.seconds);
}
writeFileSync(new URL("../web/data/hours.json", import.meta.url), JSON.stringify({ line: LINE, hours: out }));
