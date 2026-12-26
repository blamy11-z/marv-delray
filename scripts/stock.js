// Records the ten numbers and all spare lines once, before the night. Run it on the Sprite: node scripts/stock.js
import { fileURLToPath } from "node:url";
import { stock } from "../agent/show.js";
import { store } from "../agent/store.js";

const at = store(process.env.MARV_STATE ?? fileURLToPath(new URL("../state", import.meta.url)));
const { have, of } = await stock({ keep: at.path("count"), log: console.log });
console.log(`${have} of ${of} spare recordings are on the disk`);
if (have < of) process.exitCode = 1;
