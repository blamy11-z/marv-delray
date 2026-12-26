// Deepgram speaks, ffmpeg keeps him up all night.
import { spawn } from "node:child_process";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { createHash } from "node:crypto";
import { call } from "./gateway.js";
import { filters } from "./wear.js";
import { spoken } from "../web/js/words.js";
import { RATE, fromPcm, inRow, level, peaks, seconds, toPcm, trim } from "./sound.js";

export const VOICE = process.env.MARV_VOICE ?? "aura-2-arcas-en";
export async function deepgram(text, { model = VOICE, ...o } = {}) {
  const r = await call("deepgram", `/v1/speak?model=${model}&encoding=linear16&sample_rate=${RATE}&container=wav`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text }) }, { ms: 20_000, ...o });
  return Buffer.from(await r.arrayBuffer());
}
export function ffmpeg(args, input) {
  return new Promise((ok, no) => {
    const p = spawn("ffmpeg", ["-hide_banner", "-loglevel", "error", ...args]), out = [], err = [];
    p.stdout.on("data", (d) => out.push(d)); p.stderr.on("data", (d) => err.push(d)); p.on("error", no); p.stdin.on("error", () => {});
    p.on("close", (c) => (c ? no(new Error(`ffmpeg ${c}: ${Buffer.concat(err).toString().slice(0, 300)}`)) : ok(Buffer.concat(out))));
    p.stdin.end(input);
  });
}

/** Three tries, because one lost sentence at midnight cannot be asked for again. */
async function insist(f) { for (let i = 0; ; i++) try { return await f(i > 0); } catch (e) { if (i === 2) throw e; await new Promise((r) => setTimeout(r, 500 + i * 700)); } }
/** The voice service sometimes answers a one-word line with perfect silence. That counts as a failure, or he would count 7, 5. */
async function heard(speak, t) {
  const wav = await speak(t); let top = 0; for (let i = 44; i + 1 < wav.length; i += 2) top = Math.max(top, Math.abs(wav.readInt16LE(i)));
  if (top < 600) throw new Error(`silence instead of "${t.slice(0, 40)}"`); return wav;
}
const louder = (t) => (/^\S+\.$/.test(t) ? t.replace(".", "!") : t);
/** The line in his rested voice. `keep`: a folder where this clean recording is kept for the next time. */
export async function clean(text, { speak = deepgram, keep } = {}) {
  const t = spoken(text), file = keep && join(keep, createHash("sha1").update(`${VOICE}|${t}`).digest("hex").slice(0, 16) + ".wav");
  let wav = file ? await readFile(file).catch(() => null) : null;
  if (!wav) { wav = await insist((again) => heard(speak, again ? louder(t) : t)); if (file) { await mkdir(keep, { recursive: true }); await writeFile(file, wav); } }
  return wav;
}
const SHORT = /^(\p{L}|st|mr|mrs|ms|mx|dr|jr|sr|prof|mt|ft|rev|no)\.$/iu;
/** A line in two parts when it opens with nothing but the `name` it is for, or with one single word. "St." and "J." are not an opening. */
export function breaths(text, name = "") {
  const t = text.trim(), flat = (s) => s.replaceAll("’", "'"), n = name.trim(), word = /^\S+/.exec(t)?.[0] ?? "";
  const called = n && flat(t).startsWith(flat(n)) ? n + /^[.!]*/.exec(t.slice(n.length))[0] : "";
  const first = [called, SHORT.test(word) ? "" : word].find((x) => /[\p{L}\p{N}].*[.!]$/u.test(x) && t[x.length] === " ");
  return first ? [t.slice(0, first.length), t.slice(first.length + 1)] : [t];
}
/**
 * Says a line in the voice of that hour. `name`: who or what city it is for. A line often starts with nothing but a name: "Dana. Sam has been in 2027…", and the voice
 * service now and then swallows exactly that word. So a short opening is asked for on its own and put in front with a rest.
 */
export async function say(text, voice, { name, ...o } = {}) {
  const worn = await Promise.all(breaths(text, name).map(async (t) => level(trim(fromPcm(await ffmpeg(["-i", "pipe:0", "-af", filters(voice), "-ac", "1", "-ar", String(RATE), "-f", "s16le", "pipe:1"], await clean(t, o)))))));
  return worn.length > 1 ? inRow(worn, 0.34 / voice.tempo) : worn[0];
}
export const mp3 = (x) => ffmpeg(["-f", "s16le", "-ar", String(RATE), "-ac", "1", "-i", "pipe:0", "-b:a", "56k", "-f", "mp3", "pipe:1"], toPcm(x));
/** A finished recording: the file and what the page needs to show it. */
export async function record(x) { return { mp3: await mp3(x), seconds: Math.round(seconds(x) * 100) / 100, peaks: peaks(x) }; }
