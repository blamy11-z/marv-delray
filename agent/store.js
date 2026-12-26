// Everything Marv remembers lives in plain files on the Sprite's own disk, so a restart loses nothing.
import { mkdirSync, readFileSync, renameSync, writeFileSync, rmSync, existsSync } from "node:fs";
import { randomBytes, timingSafeEqual } from "node:crypto";
import { join } from "node:path";

const ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";
const code = (n) => [...randomBytes(n)].map((b) => ALPHABET[b % ALPHABET.length]).join("");
export const LIMIT = 2000;

export function store(dir) {
  for (const d of ["", "shows", "said", "ready"]) mkdirSync(join(dir, d), { recursive: true });
  const read = (f, or) => { try { return JSON.parse(readFileSync(join(dir, f), "utf8")); } catch { return or; } };
  // written beside and then renamed: a crash in the middle leaves the old file whole
  const write = (f, data) => { const p = join(dir, f); writeFileSync(`${p}.new`, Buffer.isBuffer(data) ? data : JSON.stringify(data)); renameSync(`${p}.new`, p); };
  const messages = new Map(read("messages.json", []).map((m) => [m.id, m]));
  const save = () => write("messages.json", [...messages.values()]);
  return {
    dir, write, read,
    path: (f) => join(dir, f), has: (f) => existsSync(join(dir, f)),
    add(g) {
      if (messages.size >= LIMIT) return null;
      const m = { id: code(10), key: code(20), made: Date.now(), ...g };
      messages.set(m.id, m); save(); return m;
    },
    get: (id) => messages.get(id) ?? null,
    set(id, more) { const m = messages.get(id); if (m) { Object.assign(m, more); save(); } return m ?? null; },
    remove(id, key) {
      const m = messages.get(id), a = Buffer.from(String(key ?? "")), b = Buffer.from(m?.key ?? "");
      if (!m || a.length !== b.length || !timingSafeEqual(a, b)) return false;
      messages.delete(id); save(); rmSync(join(dir, "said", `${id}.mp3`), { force: true }); return true;
    },
    /** Messages for one midnight, first come first said. */
    at: (n) => [...messages.values()].filter((m) => m.n === n),
    all: () => [...messages.values()],
    count: () => messages.size,
    diary: () => read("diary.json", []),
    note(n, text) { const d = read("diary.json", []).filter((x) => x.n !== n); d.push({ n, text }); write("diary.json", d.sort((a, b) => a.n - b.n)); },
    show: (n) => read(`shows/${n}.json`, null),
  };
}
