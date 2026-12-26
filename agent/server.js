// The page, the messages and the sound, all from one small process on the Sprite.
import http from "node:http";
import { BlockList, isIP } from "node:net";
import { createHash } from "node:crypto";
import { createReadStream, readFileSync, statSync } from "node:fs";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { NIGHT, clock as makeClock } from "./night.js";
import { checkMessage } from "./check.js";
import { store as openStore } from "./store.js";
import { host as makeHost } from "./host.js";

const WEB = fileURLToPath(new URL("../web", import.meta.url));
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json; charset=utf-8", ".svg": "image/svg+xml", ".webp": "image/webp", ".png": "image/png", ".jpg": "image/jpeg", ".woff2": "font/woff2", ".mp3": "audio/mpeg", ".txt": "text/plain; charset=utf-8" };
const HOUR = 3_600_000;
const BYTES = 7000; // one second of a recording: they are all 56 kbit/s, see voice.js
/** Addresses inside the machine or its network. That is the front door, not a person: behind it stands everybody. */
const INSIDE = new BlockList();
for (const [a, n] of [["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16], ["172.16.0.0", 12], ["192.168.0.0", 16]]) INSIDE.addSubnet(a, n, "ipv4");
for (const [a, n] of [["::", 127], ["fc00::", 7], ["fe80::", 10]]) INSIDE.addSubnet(a, n, "ipv6");
/** One household: a public IPv4 address, or the first half of an IPv6 one, which a single phone can change every second. Anything else is nobody. */
export function household(ip) {
  ip = String(ip ?? "").trim().replace(/^::ffff:(?=\d+\.)/i, ""); const v = isIP(ip); if (!v || INSIDE.check(ip, `ipv${v}`)) return null; if (v === 4) return ip;
  const [a, b] = ip.split("::").map((x) => x.split(":").filter(Boolean)); return (b ? [...a, ...Array(Math.max(0, 8 - a.length - b.length)).fill("0"), ...b] : a).slice(0, 4).map((x) => parseInt(x, 16).toString(16)).join(":");
}

export function serve({ store, host, clock, perHour = 10, perDay = 30, everybody = 240, unknown = 120, noindex = true }) {
  const seen = new Map(); // who has written how often: a hash of the address, kept in memory only
  let hour = [];          // and all messages of the last hour together, because an address can be made up
  /** The header counts only when the front door brought it. Whoever has no address of their own shares one pocket, and it is never the whole jacket. */
  function tooMany(req) {
    hour = hour.filter((x) => Date.now() - x < HOUR); if (hour.length >= everybody) return true;
    const known = household(req.socket.remoteAddress) ?? household(req.headers["fly-client-ip"]);
    const k = known ? createHash("sha256").update(known).digest("base64").slice(0, 12) : "unknown", t = Date.now(), list = (seen.get(k) ?? []).filter((x) => t - x < 24 * HOUR);
    if (list.filter((x) => t - x < HOUR).length >= (known ? perHour : unknown) || (known && list.length >= perDay)) return true;
    list.push(t); hour.push(t); seen.set(k, list); if (seen.size > 20_000) seen.clear(); return false;
  }
  const json = (res, code, body) => { res.writeHead(code, { "Content-Type": TYPES[".json"], "Cache-Control": "no-store" }); res.end(JSON.stringify(body)); };
  function file(req, res, path, { code = 200, cache = "no-cache", hold = null } = {}) {
    let s; try { s = statSync(path); if (!s.isFile()) throw 0; } catch { return false; }
    const h = { "Content-Type": TYPES[extname(path)] ?? "application/octet-stream", "Cache-Control": cache, "Accept-Ranges": "bytes", "Last-Modified": s.mtime.toUTCString() };
    if (code === 200 && cache === "no-cache" && Date.parse(req.headers["if-modified-since"]) >= Math.floor(s.mtimeMs / 1000) * 1000) { res.writeHead(304, h); res.end(); return true; }
    if (extname(path) === ".html") { // whoever shows a preview of the link wants the full address of the picture
      const at = /^[a-z0-9.-]+(:\d+)?$/i.test(req.headers.host ?? "") ? `${req.headers["x-forwarded-proto"] === "https" ? "https" : "http"}://${req.headers.host}` : "";
      const page = Buffer.from(readFileSync(path, "utf8").replace('content="/img/og.jpg"', `content="${at}/img/og.jpg"`));
      delete h["Accept-Ranges"]; h["Content-Length"] = page.length; res.writeHead(code, h); res.end(req.method === "HEAD" ? undefined : page); return true;
    }
    const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range ?? ""); let a = 0, b = s.size - 1;
    if (m && (m[1] || m[2])) {
      if (m[1]) { a = +m[1]; if (m[2]) b = Math.min(b, +m[2]); } else a = Math.max(0, s.size - +m[2]);
      if (a > b) { res.writeHead(416, { "Content-Range": `bytes */${s.size}` }); res.end(); return true; }
      code = 206; h["Content-Range"] = `bytes ${a}-${b}/${s.size}`;
    }
    h["Content-Length"] = b - a + 1; res.writeHead(code, h);
    if (req.method === "HEAD") { res.end(); return true; }
    /** Whoever leaves in the middle takes the open file with him: over 26 hours a forgotten one for every closed tab would add up. */
    const send = (from, to, end) => new Promise((ok) => {
      if (res.destroyed) return ok();
      const r = createReadStream(path, { start: from, end: to }), stop = () => r.destroy();
      res.once("close", stop); r.on("error", () => res.destroy()).on("close", () => { res.off("close", stop); ok(); }).pipe(res, { end });
    });
    if (!hold || b < hold.from) send(a, b, true);
    else (async () => { // the bytes with other people's words stay here until midnight, the player waits for them
      if (a < hold.from) await send(a, hold.from - 1, false);
      while (!hold.over() && !res.destroyed) await new Promise((r) => setTimeout(r, 50));
      if (res.destroyed) return;
      // somebody may have taken a message back in the meantime: then this is not the recording that was asked for any more
      let same = false; try { const x = statSync(path); same = hold.still() && x.size === s.size && x.mtimeMs === s.mtimeMs; } catch {}
      if (!same) return res.destroy();
      send(Math.max(a, hold.from), b, true);
    })();
    return true;
  }
  const body = (req) => new Promise((ok, no) => { let s = "", n = 0; req.on("data", (d) => { n += d.length; if (n > 4000) { no(new Error("too long")); req.destroy(); } else s += d; }); req.on("end", () => { try { ok(JSON.parse(s)); } catch (e) { no(e); } }); req.on("error", no); });

  /** What the link shows. The words stay a secret until that midnight. */
  function open(g) {
    const m = NIGHT[g.n - 1], heard = g.text && clock.now() >= m.at;
    return { id: g.id, who: g.who, city: g.city, zone: g.zone, from: g.from, fromCity: g.fromCity, fromZone: g.fromZone, n: g.n, at: m.at, late: !!g.late, example: !!g.example, now: clock.now(), speed: clock.speed, onAir: !g.quiet && g.air !== false, failed: !!g.failed, ...(heard ? { text: g.text, word: g.word, seconds: g.seconds, peaks: g.peaks, left: g.left, sound: `/said/${g.id}.mp3` } : {}) };
  }
  const past = (n) => host.left(NIGHT[n - 1]) <= 0;
  /** A recording is given out twelve seconds before it starts, so that every screen can play it at the same moment. */
  const out = (n) => { const s = store.show(n); return !!s && host.left(NIGHT[n - 1]) <= ahead(n) * 1000; };
  /** Where the messages start in a recording that is given out before midnight. */
  const secret = (n) => { const p = store.show(n).parts.find((x) => x.id); return p && !past(n) ? { from: Math.max(0, Math.floor((p.at - 0.4) * BYTES)), over: () => past(n), still: () => host.whole(n) } : null; };
  const ahead = (n) => store.show(n).zero + 12;
  const names = (s) => s.parts.filter((p) => p.id).map((p) => store.get(p.id)).filter(Boolean).map((g) => ({ who: g.who, from: g.from, city: g.city, example: !!g.example }));

  async function api(req, res, path) {
    if (path === "/api/now") return json(res, 200, host.state());
    if (path === "/api/shows") return json(res, 200, host.state().shows.filter(past).map((n) => { const s = store.show(n); return { n, city: s.city, hour: s.hour, left: s.left, seconds: s.seconds, zero: s.zero, before: s.before, after: s.after, diary: s.diary, spare: !!s.spare, people: names(s), more: s.more }; }));
    let m = /^\/api\/shows\/(\d{1,2})$/.exec(path);
    if (m) { const n = +m[1], { log, ...it } = (NIGHT[n - 1] && out(n) && store.show(n)) || {}, s = it.n && it, held = s && !past(n); return s ? json(res, 200, { ...s, held, parts: s.parts.filter((p) => !p.id || store.get(p.id)).map(({ id, ...p }) => (id ? { ...p, ...(held ? { text: "" } : {}), example: !!store.get(id).example } : p)), sound: `/sound/${s.n}.mp3?${s.rev ?? 0}` }) : NIGHT[n - 1] && store.show(n) ? json(res, 202, { n, wait: Math.ceil(host.left(NIGHT[n - 1]) - ahead(n) * 1000) }) : json(res, 404, { say: "He hasn’t been there yet." }); }
    if (path === "/api/messages" && req.method === "POST") {
      const from = req.headers.origin; if (from && (!URL.canParse(from) || new URL(from).host !== req.headers.host)) return json(res, 403, { say: "That came from another page." });
      let b; try { b = await body(req); } catch { return json(res, 400, { say: "He couldn’t read that. Try again." }); }
      const c = checkMessage(b); if (c.error) return json(res, 400, { say: c.error });
      if (tooMany(req)) return json(res, 429, { say: "That’s a lot of messages. He needs an hour before the next one." });
      const g = host.accept(c.message); if (!g) return json(res, 503, { say: "His pockets are full. He can’t take any more messages tonight." });
      return json(res, 201, { id: g.id, key: g.key, late: g.late, n: g.n });
    }
    m = /^\/api\/messages\/([a-z0-9]{10})$/.exec(path);
    if (m) {
      const g = store.get(m[1]); if (!g) return json(res, 404, { say: "There’s no message here." });
      if (req.method === "DELETE") return host.takeBack(g.id, req.headers["x-key"]) ? json(res, 200, { ok: true }) : json(res, 403, { say: "Only the person who left it can take it back." });
      return json(res, 200, open(g));
    }
    json(res, 404, { say: "Nothing here." });
  }
  return http.createServer(async (req, res) => {
    res.setHeader("X-Content-Type-Options", "nosniff"); res.setHeader("Referrer-Policy", "same-origin"); if (noindex) res.setHeader("X-Robots-Tag", "noindex");
    try {
      let m, path; try { path = decodeURIComponent(new URL(req.url, "http://x").pathname); } catch { path = "/404"; } // half a percent sign is no address
      if (path.startsWith("/api/")) return await api(req, res, path);
      if (!["GET", "HEAD"].includes(req.method)) { res.writeHead(405); return res.end(); }
      if ((m = /^\/sound\/(\d{1,2})\.mp3$/.exec(path)) && NIGHT[m[1] - 1] && out(+m[1]) && host.whole(+m[1]) && file(req, res, store.path(`shows/${m[1]}.mp3`), { hold: secret(+m[1]) })) return;
      if ((m = /^\/said\/([a-z0-9]{10})\.mp3$/.exec(path)) && store.get(m[1]) && open(store.get(m[1])).sound && file(req, res, store.path(`said/${m[1]}.mp3`))) return;
      const page = /^\/m\/[a-z0-9]{10}\/?$/.test(path) ? "/m/index.html" : path.endsWith("/") ? `${path}index.html` : extname(path) ? path : `${path}/index.html`;
      const full = normalize(join(WEB, page)); if (full.startsWith(WEB) && file(req, res, full, { cache: /\.(woff2|webp)$/.test(full) ? "public, max-age=86400" : "no-cache" })) return;
      if (!file(req, res, join(WEB, "404.html"), { code: 404 })) { res.writeHead(404); res.end("Nothing here."); }
    } catch (e) { console.error(e); if (!res.headersSent) json(res, 500, { say: "Something fell off backstage. Try again." }); else res.destroy(); }
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const clock = makeClock({ start: process.env.MARV_START, speed: +(process.env.MARV_SPEED ?? 1) }), store = openStore(process.env.MARV_STATE ?? fileURLToPath(new URL("../state", import.meta.url)));
  const log = (s) => console.log(new Date().toISOString(), s), host = makeHost({ store, clock, log }), port = +(process.env.PORT ?? 8080);
  serve({ store, host, clock, noindex: process.env.MARV_PUBLIC !== "1" }).listen(port, process.env.HOST ?? "0.0.0.0", () => log(`Marv is backstage on port ${port}${clock.rehearsal ? `, rehearsal at ${clock.speed}x` : ""}`));
  setInterval(host.tick, 1000); host.catchUp();
}
