// The page, the messages and the sound, all from one small process on the Sprite.
import http from "node:http";
import { createHash } from "node:crypto";
import { createReadStream, statSync } from "node:fs";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { NIGHT, clock as makeClock } from "./night.js";
import { checkMessage } from "./check.js";
import { store as openStore } from "./store.js";
import { host as makeHost } from "./host.js";

const WEB = fileURLToPath(new URL("../web", import.meta.url));
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json; charset=utf-8", ".svg": "image/svg+xml", ".webp": "image/webp", ".png": "image/png", ".jpg": "image/jpeg", ".woff2": "font/woff2", ".mp3": "audio/mpeg", ".txt": "text/plain; charset=utf-8" };
const HOUR = 3_600_000;

export function serve({ store, host, clock, perHour = 10, perDay = 30, noindex = true }) {
  const seen = new Map(); // who has written how often: a hash of the address, kept in memory only
  function tooMany(ip) {
    const k = createHash("sha256").update(ip).digest("base64").slice(0, 12), t = Date.now(), list = (seen.get(k) ?? []).filter((x) => t - x < 24 * HOUR);
    if (list.length >= perDay || list.filter((x) => t - x < HOUR).length >= perHour) return true;
    list.push(t); seen.set(k, list); if (seen.size > 20_000) seen.clear(); return false;
  }
  const json = (res, code, body) => { res.writeHead(code, { "Content-Type": TYPES[".json"], "Cache-Control": "no-store" }); res.end(JSON.stringify(body)); };
  function file(req, res, path, { code = 200, cache = "no-cache" } = {}) {
    let s; try { s = statSync(path); if (!s.isFile()) throw 0; } catch { return false; }
    const h = { "Content-Type": TYPES[extname(path)] ?? "application/octet-stream", "Cache-Control": cache, "Accept-Ranges": "bytes", "Last-Modified": s.mtime.toUTCString() };
    if (code === 200 && cache === "no-cache" && Date.parse(req.headers["if-modified-since"]) >= Math.floor(s.mtimeMs / 1000) * 1000) { res.writeHead(304, h); res.end(); return true; }
    const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range ?? ""); let a = 0, b = s.size - 1;
    if (m && (m[1] || m[2])) {
      if (m[1]) { a = +m[1]; if (m[2]) b = Math.min(b, +m[2]); } else a = Math.max(0, s.size - +m[2]);
      if (a > b) { res.writeHead(416, { "Content-Range": `bytes */${s.size}` }); res.end(); return true; }
      code = 206; h["Content-Range"] = `bytes ${a}-${b}/${s.size}`;
    }
    h["Content-Length"] = b - a + 1; res.writeHead(code, h);
    if (req.method === "HEAD") res.end(); else createReadStream(path, { start: a, end: b }).on("error", () => res.destroy()).pipe(res);
    return true;
  }
  const body = (req) => new Promise((ok, no) => { let s = "", n = 0; req.on("data", (d) => { n += d.length; if (n > 4000) { no(new Error("too long")); req.destroy(); } else s += d; }); req.on("end", () => { try { ok(JSON.parse(s)); } catch (e) { no(e); } }); req.on("error", no); });

  /** What the link shows. The words stay a secret until that midnight. */
  function open(g) {
    const m = NIGHT[g.n - 1], heard = g.text && (g.late || clock.now() >= m.at);
    return { id: g.id, who: g.who, city: g.city, zone: g.zone, from: g.from, fromCity: g.fromCity, fromZone: g.fromZone, n: g.n, at: m.at, late: !!g.late, now: clock.now(), speed: clock.speed, onAir: !g.quiet && g.air !== false, failed: !!g.failed, ...(heard ? { text: g.text, word: g.word, seconds: g.seconds, peaks: g.peaks, left: g.left, sound: `/said/${g.id}.mp3` } : {}) };
  }
  /** An appearance is given out a minute before its zero, so that every screen can start it at the same moment. */
  const early = (n) => host.left(NIGHT[n - 1]) > 70_000;
  const names = (s) => s.parts.filter((p) => p.id).map((p) => store.get(p.id)).filter(Boolean).map((g) => ({ who: g.who, from: g.from, city: g.city }));

  async function api(req, res, path) {
    if (path === "/api/now") return json(res, 200, host.state());
    if (path === "/api/shows") return json(res, 200, host.state().shows.filter((n) => !early(n)).map((n) => { const s = store.show(n); return { n, city: s.city, hour: s.hour, left: s.left, seconds: s.seconds, zero: s.zero, before: s.before, after: s.after, diary: s.diary, people: names(s), more: s.more }; }));
    let m = /^\/api\/shows\/(\d{1,2})$/.exec(path);
    if (m) { const s = NIGHT[m[1] - 1] && !early(+m[1]) && store.show(+m[1]); return s ? json(res, 200, { ...s, parts: s.parts.filter((p) => !p.id || store.get(p.id)), sound: `/sound/${s.n}.mp3?${s.rev ?? 0}` }) : json(res, 404, { say: "He hasn’t been there yet." }); }
    if (path === "/api/messages" && req.method === "POST") {
      const from = req.headers.origin; if (from && new URL(from).host !== req.headers.host) return json(res, 403, { say: "That came from another page." });
      let b; try { b = await body(req); } catch { return json(res, 400, { say: "He couldn’t read that. Try again." }); }
      const c = checkMessage(b); if (c.error) return json(res, 400, { say: c.error });
      if (tooMany(String(req.headers["fly-client-ip"] ?? req.socket.remoteAddress))) return json(res, 429, { say: "That’s a lot of messages. He needs an hour before the next one." });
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
      const path = decodeURIComponent(new URL(req.url, "http://x").pathname); let m;
      if (path.startsWith("/api/")) return await api(req, res, path);
      if (!["GET", "HEAD"].includes(req.method)) { res.writeHead(405); return res.end(); }
      if ((m = /^\/sound\/(\d{1,2})\.mp3$/.exec(path)) && NIGHT[m[1] - 1] && !early(+m[1]) && host.whole(+m[1]) && file(req, res, store.path(`shows/${m[1]}.mp3`))) return;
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
