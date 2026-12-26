// What the automation runs at 5, 20, 35 and 50 minutes past every hour, ten minutes before a midnight can happen.
// It wakes the Sprite, and the service starts with it. When a midnight is near, this stays until it is over,
// so that the Sprite does not fall asleep in the middle of a countdown. Then it puts the recording away.
import { fileURLToPath } from "node:url";
import { NIGHT } from "./night.js";
import { archive } from "./box.js";
import { store as openStore } from "./store.js";

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
/** The midnight he has to get up for, or nothing. `reach` is in real milliseconds. */
export const wanted = ({ now, speed = 1 }, reach = 12 * 60_000) => NIGHT.find((m) => m.at > now && (m.at - now) / speed <= reach) ?? null;

export async function tick({ base = `http://127.0.0.1:${process.env.PORT ?? 8080}`, log = console.log, pause = 5000, store, put = archive, tries = 6 } = {}) {
  const ask = async () => (await fetch(`${base}/api/now`, { signal: AbortSignal.timeout(5000) })).json();
  let s = null; for (let i = 0; i < 24 && !s; i++) s = await ask().catch(() => wait(pause).then(() => null));
  if (!s) throw new Error("the service did not come up");
  const m = wanted(s); if (!m) { log("no midnight close by, back to sleep"); } else {
    log(`up for ${m.city}`);
    for (;;) { await wait(pause); s = await ask().catch(() => s); if (s.now > m.at + 60_000 * s.speed) break; }
    log(s.shows.includes(m.n) ? `${m.city} is done` : `${m.city} did NOT go on air`);
  }
  const shelf = store ?? openStore(process.env.MARV_STATE ?? fileURLToPath(new URL("../state", import.meta.url)));
  for (let i = 0; i < tries; i++) { // the connector renews its sign-in once an hour, and that can take a minute; what is left over goes next time
    try { const sent = await put(shelf); if (sent.length) log(`put away in Box: ${sent.join(", ")}`); break; } catch (e) { log(`Box: ${e.message.slice(0, 200)}`); if (i < tries - 1) await wait(pause * 4); }
  }
  return m;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) await tick();
