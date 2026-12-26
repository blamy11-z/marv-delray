// The two Fontshare families may be used on a site but not passed on in a repository, so they are fetched once here.
// Geist Mono is under the SIL Open Font License. Run: npm run fonts
import { mkdirSync, writeFileSync } from "node:fs";
const out = new URL("../web/fonts/", import.meta.url); mkdirSync(out, { recursive: true });
const get = async (u) => { const r = await fetch(u.startsWith("//") ? `https:${u}` : u, { headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36" } }); if (!r.ok) throw new Error(`${r.status} ${u}`); return r; };
for (const [name, weights] of [["erode", [400, 500]], ["switzer", [400, 500]]]) for (const w of weights) {
  const css = await (await get(`https://api.fontshare.com/v2/css?f[]=${name}@${w}&display=swap`)).text(), url = /url\(['"]?([^'")]+\.woff2)/.exec(css)?.[1];
  if (!url) throw new Error(`no woff2 for ${name} ${w}`); writeFileSync(new URL(`${name}-${w}.woff2`, out), Buffer.from(await (await get(url)).arrayBuffer())); console.log(`${name} ${w}`);
}
const css = await (await get("https://fonts.googleapis.com/css2?family=Geist+Mono:wght@100..900&display=swap")).text(), latin = css.slice(css.lastIndexOf("/* latin */"));
writeFileSync(new URL("geist-mono.woff2", out), Buffer.from(await (await get(/url\(([^)]+\.woff2)\)/.exec(latin)[1])).arrayBuffer())); console.log("geist mono");
