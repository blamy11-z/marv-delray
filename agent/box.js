// A copy of every midnight goes to Box, through its connector. A problem here never touches the show.
import { readFileSync } from "node:fs";
import { call } from "./gateway.js";
import { NIGHT } from "./night.js";

const NAME = "Marv Delray, New Year 2027";
const two = (n) => String(n).padStart(2, "0"), safe = (s) => s.replace(/[\\/:*?"<>|]/g, "");
/** The name of a midnight in the folder: "31 Chicago". */
export const title = (n) => `${two(n)} ${safe(NIGHT[n - 1].city)}`;
/** What he said there, to read. */
export const sheet = (s) => [`${s.city}, midnight ${s.n} of 38`, `Hour ${Math.floor(s.hour)}. ${s.left.toLocaleString("en-US")} of 3,800 sequins left.`, "", ...s.parts.filter((p) => p.kind !== "count").map((p) => p.text), "", `Diary: ${s.diary}`, s.spare ? "The writer was refused three times here, so these lines were written by a person in advance." : `Written by ${s.model}.`].join("\r\n");

async function folder(store, o) {
  const b = store.read("box.json") ?? {}; if (b.folder) return b.folder;
  let id; try { id = (await (await call("box", "/2.0/folders", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: NAME, parent: { id: "0" } }) }, o)).json()).id; }
  catch (e) { id = /"conflicts":\s*\[?\s*\{[^}]*"id":\s*"(\d+)"/.exec(e.message)?.[1]; if (!id) throw e; } // it is there from an earlier try
  store.write("box.json", { ...b, folder: id }); return id;
}
async function upload(name, type, bytes, parent, o) {
  const f = new FormData(); f.append("attributes", JSON.stringify({ name, parent: { id: parent } })); f.append("file", new Blob([bytes], { type }), name);
  try { return (await (await call("box", "/api/2.0/files/content", { method: "POST", body: f }, o)).json()).entries?.[0]?.id; } catch (e) { if (!/ 409:/.test(e.message)) throw e; }
}
/** Sends everything that is finished and not in Box yet. Returns the numbers it sent. */
export async function archive(store, o = {}) {
  const sent = [], done = new Set(store.read("box.json")?.done ?? []);
  for (const { n } of NIGHT) {
    if (done.has(n) || !store.has(`shows/${n}.json`)) continue;
    const id = await folder(store, o), s = store.show(n), old = store.read("box.json").files?.[n] ?? [];
    for (const x of old) await call("box", `/2.0/files/${x}`, { method: "DELETE" }, o).catch((e) => { if (!/ 404:/.test(e.message)) throw e; }); // a message was taken back, so the old copy goes first
    const files = [await upload(`${title(n)}.mp3`, "audio/mpeg", readFileSync(store.path(`shows/${n}.mp3`)), id, o), await upload(`${title(n)}.txt`, "text/plain", Buffer.from(sheet(s)), id, o)].filter(Boolean);
    done.add(n); sent.push(n); const b = store.read("box.json"); store.write("box.json", { ...b, done: [...done], files: { ...b.files, [n]: files } });
  }
  return sent;
}
