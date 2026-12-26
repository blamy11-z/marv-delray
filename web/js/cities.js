// Search over about 7,800 cities. The file is fetched when somebody opens the list for the first time.
import { NIGHT, midnightOf } from "./midnights.js";

const plain = (s) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/['’]/g, "").replace(/[.-]/g, " ").replace(/\s+/g, " ").trim();
const country = new Intl.DisplayNames(["en"], { type: "region" });
const SHORT = { nyc: "new york", la: "los angeles", sf: "san francisco", dc: "washington", vegas: "las vegas", philly: "philadelphia", nola: "new orleans" };
const place = (city, region, cc, zone) => ({ city, zone, where: cc === "US" ? region : region ? `${region}, ${country.of(cc)}` : country.of(cc) });

/** Big ones, in the order midnight reaches them. Shown before anything is typed. */
export const BIG = [
  ["Auckland", "", "NZ", "Pacific/Auckland"], ["Sydney", "New South Wales", "AU", "Australia/Sydney"], ["Tokyo", "", "JP", "Asia/Tokyo"], ["Manila", "", "PH", "Asia/Manila"], ["Mumbai", "", "IN", "Asia/Kolkata"], ["Dubai", "", "AE", "Asia/Dubai"],
  ["Paris", "", "FR", "Europe/Paris"], ["London", "", "GB", "Europe/London"], ["Rio de Janeiro", "", "BR", "America/Sao_Paulo"], ["New York", "New York", "US", "America/New_York"], ["Chicago", "Illinois", "US", "America/Chicago"], ["Denver", "Colorado", "US", "America/Denver"],
  ["Los Angeles", "California", "US", "America/Los_Angeles"], ["Anchorage", "Alaska", "US", "America/Anchorage"], ["Honolulu", "Hawaii", "US", "Pacific/Honolulu"],
].map((r) => place(...r));

let ready = null;
export const load = () => (ready ??= fetch("/data/cities.json").then((r) => (r.ok ? r.json() : Promise.reject(new Error(r.status)))).then((d) => d.cities.map(([c, r, cc, z, asc]) => ({ key: plain(c), alt: asc ? plain(asc) : "", raw: [c, r, cc, d.zones[z]] }))).catch((e) => { ready = null; throw e; }));

/** Best matches first: the name starts with the query, then a later word does; big cities before small ones. */
export async function find(query, limit = 40) {
  const q = plain(SHORT[plain(query)] ?? query);
  if (!q) return BIG;
  const all = await load(), best = [], rest = [], tokens = q.split(" ");
  for (const r of all) {
    if (r.key.startsWith(q) || r.alt.startsWith(q)) best.push(r);
    else if (` ${r.key}`.includes(` ${q}`)) rest.push(r);
    else if (tokens.length > 1 && r.key.startsWith(tokens[0])) { r.full ??= plain(`${r.raw[0]} ${place(...r.raw).where}`); if (tokens.every((t) => ` ${r.full}`.includes(` ${t}`))) best.push(r); }
    if (best.length >= limit) break;
  }
  return [...best, ...rest].slice(0, limit).map((r) => place(...r.raw)).filter((p) => midnightOf(p.zone));
}
/** The visitor's own city as far as the clock knows it: the city its time zone is named after. */
export function home() {
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone, m = midnightOf(zone);
  if (!m) return BIG[9];
  const own = BIG.find((p) => p.zone === zone);
  if (own) return own;
  const last = zone.split("/").at(-1).replaceAll("_", " "), n = NIGHT.find((x) => x.zone === zone);
  return { city: n?.city ?? last, zone, where: "" };
}
