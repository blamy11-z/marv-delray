// Gives Marv the messages in data/examples.json, so that nobody meets an empty jacket. We wrote them, and the site says so:
// each one carries `example: true`, and the show, the list and its own page mark it. Run it while the service is stopped.
// Run: MARV_STATE=<folder> node scripts/examples.js [--remove]
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { checkMessage } from "../agent/check.js";
import { midnightOf } from "../agent/night.js";
import { store as openStore } from "../agent/store.js";

export function examples(store, { remove = false } = {}) {
  const list = JSON.parse(readFileSync(new URL("../data/examples.json", import.meta.url), "utf8")), have = store.all().filter((g) => g.example);
  if (remove) { have.forEach((g) => store.remove(g.id, g.key)); return { added: 0, removed: have.length }; }
  let added = 0;
  for (const x of list) {
    if (have.some((g) => g.who === x.who && g.from === x.from)) continue;
    const c = checkMessage(x); if (c.error) throw new Error(`${x.who}: ${c.error}`);
    store.add({ ...c.message, n: midnightOf(x.zone).n, late: false, example: true, air: true }); // we read them ourselves, no verdict needed
    added++;
  }
  return { added, removed: 0 };
}
if (process.argv[1] === fileURLToPath(import.meta.url)) console.log(examples(openStore(process.env.MARV_STATE ?? fileURLToPath(new URL("../state", import.meta.url))), { remove: process.argv.includes("--remove") }));
