// A copy of every midnight goes to Box, through its connector. A problem here never touches the show.
// Only Marv's own part leaves the Sprite. What people wrote comes last on every recording and is cut off before the copy is made:
// the connector cannot delete anything in Box, so nothing goes there that somebody may want back.
import { readFileSync } from "node:fs";
import { call } from "./gateway.js";
import { NIGHT } from "./night.js";
import { ffmpeg } from "./voice.js";

const FOLDER = process.env.MARV_BOX_FOLDER ?? "Marv Delray, New Year 2027"; // a rehearsal gets a folder of its own
/** The name of a midnight in the folder: "31 Chicago". */
export const title = (n) => `${String(n).padStart(2, "0")} ${NIGHT[n - 1].city.replace(/[\\/:*?"<>|]/g, "")}`;
const own = (s) => s.parts.filter((p) => p.kind === "before" || p.kind === "after");
/** What he said there, to read. */
export const sheet = (s) => [`${s.city}, midnight ${s.n} of 38`, `Hour ${Math.floor(s.hour)}. ${s.left.toLocaleString("en-US")} of 3,800 sequins left.`, "", ...own(s).map((p) => p.text), "", `Diary: ${s.diary}`, s.spare ? "Spare lines, written in advance: here the writer was refused three times, or silent." : `Written by ${s.model}.`].join("\r\n");
/** The recording up to the end of his own words. */
export const sound = (s, mp3) => { const last = own(s).at(-1); return ffmpeg(["-f", "mp3", "-i", "pipe:0", "-t", String(last.at + last.for + 0.6), "-b:a", "56k", "-f", "mp3", "pipe:1"], mp3); };

const taken = (e) => (/ 409:/.test(e.message) ? /"conflicts":\s*\[?\s*\{[^}]*"id":\s*"(\d+)"/.exec(e.message)?.[1] : null); // it is there from an earlier try
async function folder(store, o) {
  const known = store.read("box.json")?.folder; if (known) return known;
  let id; try { id = (await (await call("box", "/2.0/folders", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: FOLDER, parent: { id: "0" } }) }, o)).json()).id; }
  catch (e) { id = taken(e); if (!id) throw e; }
  store.write("box.json", { done: [], ...store.read("box.json"), folder: id }); return id;
}
async function upload(name, type, bytes, parent, o) {
  const f = new FormData(); f.append("attributes", JSON.stringify({ name, parent: { id: parent } })); f.append("file", new Blob([bytes], { type }), name);
  try { await call("box", "/upload/files/content", { method: "POST", body: f }, o); } catch (e) { if (!taken(e)) throw e; }
}
/** Sends every finished midnight that is not in Box yet. Returns the numbers it sent. */
export async function archive(store, o = {}) {
  const sent = [];
  for (const { n } of NIGHT) {
    const s = store.show(n); if (!s || store.read("box.json")?.done.includes(n)) continue;
    const parent = await folder(store, o);
    await upload(`${title(n)}.mp3`, "audio/mpeg", await sound(s, readFileSync(store.path(`shows/${n}.mp3`))), parent, o); await upload(`${title(n)}.txt`, "text/plain", Buffer.from(sheet(s)), parent, o);
    const b = store.read("box.json"); store.write("box.json", { ...b, done: [...b.done, n] }); sent.push(n);
  }
  return sent;
}
