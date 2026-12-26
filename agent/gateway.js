// Every outside service is reached through a Sprites connector. The Sprite holds no keys:
// the gateway recognises this Sprite and adds the credential on its way out.
const LIST = "http://sprite.internal/v1/gateway/list";
let cache = null;

/** Finds the gateway address of a connected provider, e.g. "deepgram". */
export async function gateway(provider, { fetch = globalThis.fetch, env = process.env } = {}) {
  const fixed = env[`MARV_${provider.toUpperCase()}_URL`]; if (fixed) return fixed.replace(/\/$/, "");
  cache ??= (async () => { const r = await fetch(LIST, { signal: AbortSignal.timeout(5000) }); if (!r.ok) throw new Error(`gateway list: ${r.status}`); return (await r.json()).connections ?? []; })();
  let all; try { all = await cache; } catch (e) { cache = null; throw e; }
  const hit = all.find((c) => [c.provider, c.provider_id, c.slug, c.name].some((v) => String(v ?? "").toLowerCase().includes(provider)));
  if (!hit?.gateway_base_url) throw new Error(`no ${provider} connector for this Sprite`);
  return hit.gateway_base_url.replace(/\/$/, "");
}
/** Away from a Sprite there is no gateway. With a key in the environment the same code talks to the provider directly. */
function laptop(provider, env) {
  if (provider === "deepgram" && env.DEEPGRAM_API_KEY) return { base: "https://api.deepgram.com", headers: { Authorization: `Token ${env.DEEPGRAM_API_KEY}` } };
  if (provider === "gemini" && env.GEMINI_API_KEY) return { base: "https://generativelanguage.googleapis.com", headers: { "x-goog-api-key": env.GEMINI_API_KEY } };
  return null;
}
/** One request through a connector: a time limit, and the answer's text in the error when it fails. */
export async function call(provider, path, init = {}, { ms = 45_000, ...o } = {}) {
  const own = laptop(provider, o.env ?? process.env), base = own?.base ?? (await gateway(provider, o));
  const r = await (o.fetch ?? fetch)(base + path, { ...init, headers: { ...init.headers, ...own?.headers }, signal: AbortSignal.timeout(ms) });
  if (!r.ok) throw new Error(`${provider} ${r.status}: ${(await r.text()).slice(0, 1500)}`);
  return r;
}
export const forget = () => (cache = null);
