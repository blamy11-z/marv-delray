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
/** Sends one file. When it is there already, it becomes a new version of it: the connector does not let anybody delete. */
async function upload(name, type, bytes, parent, old, o) {
  const f = new FormData(); f.append("attributes", JSON.stringify(old ? { name } : { name, parent: { id: parent } })); f.append("file", new Blob([bytes], { type }), name);
  try { return (await (await call("box", `/api/2.0/files/${old ? `${old}/` : ""}content`, { method: "POST", body: f }, o)).json()).entries?.[0]?.id ?? old; }
  catch (e) { const id = / 409:/.test(e.message) && !old && /"conflicts":\s*\[?\s*\{[^}]*"id":\s*"(\d+)"/.exec(e.message)?.[1]; if (!id) throw e; return upload(name, type, bytes, parent, id, o); }
}
/**
 * Sends every finished midnight that is not in Box yet, or that has changed since, because a message was taken back.
 * Returns the numbers it sent. Only this function writes box.json.
 */
export async function archive(store, o = {}) {
  const sent = [], note = (more) => store.write("box.json", { ...store.read("box.json"), ...more });
  for (const { n } of NIGHT) {
    const s = store.show(n), rev = s?.rev ?? 0; if (!s || store.read("box.json")?.revs?.[n] === rev) continue;
    const parent = await folder(store, o);
    for (const [end, type, bytes] of [["mp3", "audio/mpeg", readFileSync(store.path(`shows/${n}.mp3`))], ["txt", "text/plain", Buffer.from(sheet(s))]]) {
      const name = `${title(n)}.${end}`, files = store.read("box.json").files ?? {}, id = await upload(name, type, bytes, parent, files[name], o);
      note({ files: { ...store.read("box.json").files, [name]: id } }); // written down at once, so that the next version finds it
    }
    note({ revs: { ...store.read("box.json").revs, [n]: rev } }); sent.push(n);
  }
  return sent;
}
