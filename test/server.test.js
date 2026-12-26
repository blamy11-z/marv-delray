// The whole backstage with a fake voice and a fake writer: messages, secrets, limits, and what happens at midnight.
import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import fs from "node:fs";
import { syncBuiltinESMExports } from "node:module";
import { mkdtempSync, existsSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { store as openStore } from "../agent/store.js";
import { host as makeHost, LAST_CALL } from "../agent/host.js";
import { household, serve } from "../agent/server.js";
import { ffmpeg, say } from "../agent/voice.js";
import { NIGHT } from "../agent/night.js";
import { prepare, stock } from "../agent/show.js";
import { examples } from "../scripts/examples.js";

const wav = (loud = 9000, s = 0.5) => { const n = Math.round(s * 24000), b = Buffer.alloc(44 + n * 2); b.write("RIFF", 0); b.writeUInt32LE(36 + n * 2, 4); b.write("WAVEfmt ", 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(24000, 24); b.writeUInt32LE(48000, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write("data", 36); b.writeUInt32LE(n * 2, 40); for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(Math.sin(i / 12) * loud), 44 + i * 2); return b; };
const speak = async () => wav();
const DANA = { who: "Dana", city: "Chicago", zone: "America/Chicago", from: "Sam", fromCity: "Tokyo", fromZone: "Asia/Tokyo", word: "Sorry about the lamp.", quiet: false };
/** A backstage whose clock stands where the test puts it. */
async function backstage(t, at, { judge = async () => ({ air: true }), voice = speak, line = "Chicago. I left a cuff in Denver and it has not written.", ...limits } = {}) {
  const dir = mkdtempSync(join(tmpdir(), "marv-")), clock = { t: at, speed: 1, rehearsal: true, now() { return this.t; }, real: (x) => x }, store = openStore(dir);
  const host = makeHost({ store, clock, speak: voice, judge, log() {}, ask: async () => ({ before: line, after: "Happy New Year, Chicago. Mind the cuff.", diary: "Lost a cuff." }) });
  const s = serve({ store, host, clock, ...limits }); await new Promise((r) => s.listen(0, "127.0.0.1", r)); t.after(() => s.close());
  const base = `http://127.0.0.1:${s.address().port}`, call = async (p, o) => { const r = await fetch(base + p, o); return { code: r.status, body: await r.json().catch(() => null), type: r.headers.get("content-type") }; };
  return { base, dir, clock, store, host, call, send: (g, ip = "203.0.113.9") => call("/api/messages", { method: "POST", headers: { "Content-Type": "application/json", ...(ip ? { "Fly-Client-IP": ip } : {}) }, body: JSON.stringify(g) }) };
}
const until = async (f) => { for (let i = 0; i < 300; i++) { if (f()) return; await new Promise((r) => setTimeout(r, 50)); } throw new Error("it never happened"); };
const CHICAGO = NIGHT[30];

test("the words stay secret until that midnight, and then the link plays them", async (t) => {
  const b = await backstage(t, CHICAGO.at - 3_600_000), sent = await b.send(DANA); await until(() => b.store.get(sent.body.id).air); assert.equal(sent.code, 201); assert.equal(sent.body.late, false);
  const early = (await b.call(`/api/messages/${sent.body.id}`)).body; assert.equal(early.who, "Dana"); for (const k of ["word", "text", "sound", "key"]) assert.equal(early[k], undefined, `${k} is out too early`);
  assert.equal((await b.call(`/said/${sent.body.id}.mp3`)).code, 404);
  b.clock.t = CHICAGO.at - 500_000; await b.host.getReady(CHICAGO); b.clock.t = CHICAGO.at - LAST_CALL + 1000; await b.host.goOnAir(CHICAGO);
  assert.equal((await b.call(`/api/messages/${sent.body.id}`)).body.text, undefined); assert.deepEqual(Object.keys((await b.call("/api/shows/31")).body), ["n", "wait"], "the show is given out only half a minute before");
  b.clock.t = CHICAGO.at + 1; const late = (await b.call(`/api/messages/${sent.body.id}`)).body; assert.match(late.text, /fifteen hours/); assert.equal(late.key, undefined);
  const show = (await b.call("/api/shows/31")).body; assert.equal(show.parts.filter((p) => p.kind === "count").length, 10); assert.ok(show.parts.some((p) => p.kind === "message"));
  const zero = show.parts.find((p) => p.text === "10").at + 10; assert.ok(Math.abs(zero - show.zero) < 0.02, "ten is said ten seconds before zero");
});
test("a message in the last minute is recorded at once, and still waits for midnight", async (t) => {
  const b = await backstage(t, CHICAGO.at - 40_000), { body } = await b.send(DANA); assert.equal(body.late, false, "midnight has not been there yet");
  await until(() => b.store.has(`said/${body.id}.mp3`)); const early = (await b.call(`/api/messages/${body.id}`)).body;
  for (const k of ["word", "text", "sound"]) assert.equal(early[k], undefined, `${k} is out too early`); assert.equal((await b.call(`/said/${body.id}.mp3`)).code, 404);
  b.clock.t = CHICAGO.at + 1; assert.match((await b.call(`/api/messages/${body.id}`)).body.text, /fifteen hours/);
});
test("the show is given out just before it starts, and what people wrote is covered until zero", async (t) => {
  const b = await backstage(t, CHICAGO.at - 3_600_000), { body } = await b.send(DANA); await until(() => b.store.get(body.id).air);
  b.clock.t = CHICAGO.at - 500_000; await b.host.getReady(CHICAGO); b.clock.t = CHICAGO.at - 70_000; await b.host.goOnAir(CHICAGO); const { zero } = b.store.show(31);
  b.clock.t = CHICAGO.at - (zero + 14) * 1000; const wait = await b.call("/api/shows/31"); assert.equal(wait.code, 202); assert.deepEqual(wait.body, { n: 31, wait: 2000 }); assert.equal((await b.call("/sound/31.mp3")).code, 404);
  b.clock.t = CHICAGO.at - (zero + 10) * 1000; const soon = (await b.call("/api/shows/31")).body; assert.equal(soon.held, true); const all = readFileSync(b.store.path("shows/31.mp3")), first = b.store.show(31).parts.find((p) => p.id).at;
  const got = []; let over = false; const r = await fetch(`${b.base}/sound/31.mp3`), read = (async () => { for await (const c of r.body) got.push(Buffer.from(c)); over = true; })(); assert.equal(r.status, 200);
  await new Promise((ok) => setTimeout(ok, 400)); const now = Buffer.concat(got).length; assert.equal(over, false, "the rest waits for midnight"); assert.ok(now <= first * 7000 && now > (first - 1) * 7000, `${now} bytes, the messages start at ${first} s`); assert.ok(first > zero + 1);
  const late = fetch(`${b.base}/sound/31.mp3`, { headers: { Range: `bytes=${now + 100}-` } }).then((x) => x.arrayBuffer());
  assert.ok(soon.parts.some((p) => p.kind === "message")); assert.doesNotMatch(JSON.stringify(soon), new RegExp(body.id), "the address of the message stays secret too"); assert.doesNotMatch(JSON.stringify(soon), /lamp|Dana/); assert.deepEqual((await b.call("/api/shows")).body, []);
  b.clock.t = CHICAGO.at + 1; const then = (await b.call("/api/shows/31")).body; assert.equal(then.held, false); assert.match(JSON.stringify(then.parts), /lamp/); await read; assert.ok(Buffer.concat(got).equals(all), "nothing is lost at the seam"); assert.equal((await late).byteLength, all.length - now - 100); assert.equal((await b.call("/api/shows")).body.length, 1);
});
test("a voice that was away gets five more tries, not a hundred", async (t) => {
  const b = await backstage(t, CHICAGO.at + 60_000), { body } = await b.send(DANA); await until(() => b.store.has(`said/${body.id}.mp3`)); rmSync(b.store.path(`said/${body.id}.mp3`));
  await b.host.catchUp(); assert.ok(b.store.has(`said/${body.id}.mp3`), "it was missing, so it is said again"); rmSync(b.store.path(`said/${body.id}.mp3`)); b.store.set(body.id, { tries: 5 });
  await b.host.catchUp(); assert.equal(b.store.has(`said/${body.id}.mp3`), false);
});
test("broken addresses and strange origins get an answer, not an accident", async (t) => {
  const b = await backstage(t, CHICAGO.at + 1); assert.equal((await b.call("/%E0")).code, 404);
  assert.equal((await b.call("/api/messages", { method: "POST", headers: { Origin: "null" }, body: JSON.stringify(DANA) })).code, 403);
});
test("only the sender can take a message back, and the recording goes with it", async (t) => {
  const b = await backstage(t, CHICAGO.at + 7_200_000), { body } = await b.send(DANA); assert.equal(body.late, true);
  await until(() => existsSync(join(b.dir, "said", `${body.id}.mp3`)));
  assert.equal((await b.call(`/api/messages/${body.id}`, { method: "DELETE", headers: { "X-Key": "guess" } })).code, 403);
  assert.equal((await b.call(`/api/messages/${body.id}`, { method: "DELETE", headers: { "X-Key": body.key } })).code, 200);
  assert.equal((await b.call(`/api/messages/${body.id}`)).code, 404); assert.equal(existsSync(join(b.dir, "said", `${body.id}.mp3`)), false);
});
test("no verdict means it stays off the show", async (t) => {
  const b = await backstage(t, CHICAGO.at - 3_600_000, { judge: async () => { throw new Error("busy"); } }), { body } = await b.send(DANA);
  b.clock.t = CHICAGO.at - 500_000; await b.host.getReady(CHICAGO); b.clock.t = CHICAGO.at - 60_000; await b.host.goOnAir(CHICAGO); b.clock.t = CHICAGO.at + 1;
  const show = (await b.call("/api/shows/31")).body; assert.equal(show.parts.some((p) => p.kind === "message"), false); assert.equal(show.more, 1);
  await until(() => b.store.get(body.id).text); assert.match((await b.call(`/api/messages/${body.id}`)).body.text, /Sam says/, "the link plays it all the same");
});
test("a no keeps it off the show, also when somebody wrote to himself", async (t) => {
  const asked = [], b = await backstage(t, CHICAGO.at - 3_600_000, { judge: async (q) => { asked.push(q); return { air: false }; } });
  const a = (await b.send(DANA)).body, me = (await b.send({ ...DANA, from: "", word: "" })).body; await until(() => b.store.get(a.id).air === false && b.store.get(me.id).air === false); assert.equal(asked.length, 2);
  assert.equal((await b.call(`/api/messages/${a.id}`)).body.onAir, false);
});
test("a message that is taken back after its midnight is cut out of the show as well", async (t) => {
  const b = await backstage(t, CHICAGO.at - 3_600_000), one = (await b.send(DANA)).body, two = (await b.send({ ...DANA, who: "Rosie", word: "Save me some pie." })).body; await until(() => b.store.get(one.id).air && b.store.get(two.id).air);
  b.clock.t = CHICAGO.at - 500_000; await b.host.getReady(CHICAGO); b.clock.t = CHICAGO.at - 60_000; await b.host.goOnAir(CHICAGO); b.clock.t = CHICAGO.at + 1;
  const before = b.store.show(31), p = before.parts.find((x) => x.id === one.id); assert.ok(p); assert.equal((await b.call(`/api/messages/${one.id}`, { method: "DELETE", headers: { "X-Key": one.key } })).code, 200);
  await until(() => !b.store.show(31).parts.some((x) => x.id === one.id)); const after = (await b.call("/api/shows/31")).body;
  assert.doesNotMatch(JSON.stringify(after), /lamp|Dana/); assert.match(JSON.stringify(after), /Rosie/); assert.equal(after.peaks[Math.round((p.at + p.for / 2) * 20)], "#"); assert.equal(after.peaks.length, before.peaks.length);
  const pcm = await ffmpeg(["-f", "mp3", "-ss", String(p.at + 0.1), "-t", String(p.for - 0.2), "-i", "pipe:0", "-f", "s16le", "-ac", "1", "pipe:1"], readFileSync(b.store.path("shows/31.mp3"))); let top = 0; for (let i = 0; i + 1 < pcm.length; i += 2) top = Math.max(top, Math.abs(pcm.readInt16LE(i))); assert.ok(top < 200, `still ${top} loud`);
});
test("two people who take their messages back in the same second both get their wish", async (t) => {
  const b = await backstage(t, CHICAGO.at - 3_600_000), all = []; for (const who of ["Dana", "Rosie", "Walt"]) all.push((await b.send({ ...DANA, who })).body); await until(() => all.every((g) => b.store.get(g.id).air));
  b.clock.t = CHICAGO.at - 500_000; await b.host.getReady(CHICAGO); b.clock.t = CHICAGO.at - 60_000; await b.host.goOnAir(CHICAGO); b.clock.t = CHICAGO.at + 1;
  await Promise.all(all.slice(0, 2).map((g) => b.call(`/api/messages/${g.id}`, { method: "DELETE", headers: { "X-Key": g.key } })));
  assert.doesNotMatch(JSON.stringify((await b.call("/api/shows/31")).body.parts), /Dana|Rosie/, "the words are gone at once"); await until(() => b.host.whole(31)); assert.deepEqual(b.store.show(31).parts.filter((p) => p.id).map((p) => p.id), [all[2].id]); assert.ok(b.store.show(31).rev >= 1);
});
test("bad and too many messages are turned away in his own words", async (t) => {
  const b = await backstage(t, CHICAGO.at - 3_600_000, { perHour: 3 });
  for (const bad of [{ ...DANA, who: "" }, { ...DANA, zone: "Mars/Base" }, { ...DANA, word: "see https://example.com" }]) { const r = await b.send(bad); assert.equal(r.code, 400, JSON.stringify(bad)); assert.ok(r.body.say.length > 10); }
  for (let i = 0; i < 3; i++) assert.equal((await b.send(DANA)).code, 201); assert.equal((await b.send(DANA)).code, 429);
  assert.equal((await b.call("/api/messages", { method: "POST", headers: { Origin: "https://elsewhere.example" }, body: "{}" })).code, 403);
});
test("nothing outside the web folder is served", async (t) => { const b = await backstage(t, CHICAGO.at); for (const p of ["/..%2f..%2fpackage.json", "/%2e%2e/agent/server.js", "/state/messages.json", "/m/short"]) assert.equal((await b.call(p)).code, 404, p); });
test("a silent recording is asked for again and never kept", async () => {
  const dir = mkdtempSync(join(tmpdir(), "marv-")), asked = []; const x = await say("Six.", { semitones: 0, tempo: 1, grit: 0 }, { keep: dir, speak: async (s) => { asked.push(s); return wav(asked.length < 3 ? 0 : 9000); } });
  assert.deepEqual(asked, ["Six.", "Six!", "Six!"]); assert.ok(x.length > 5000); assert.equal(readdirSync(dir).length, 1);
  await assert.rejects(say("Seven.", { semitones: 0, tempo: 1, grit: 0 }, { keep: dir, speak: async () => wav(0) }), /silence/); assert.equal(readdirSync(dir).length, 1);
});
test("an address can be made up, so the whole site has a limit too, and the front door is not taken for one person", async (t) => {
  const b = await backstage(t, CHICAGO.at - 3_600_000, { perHour: 1, everybody: 5, unknown: 3 });
  for (const ip of ["", "10.0.0.1", "192.168.1.7"]) assert.equal((await b.send(DANA, ip)).code, 201); assert.equal((await b.send(DANA, "10.0.0.2")).code, 429, "a made up inside address is no way around the limit");
  assert.equal((await b.send(DANA, "203.0.113.1")).code, 201); assert.equal((await b.send(DANA, "203.0.113.2")).code, 201); assert.equal((await b.send(DANA, "203.0.113.3")).code, 429);
});
test("a message that is taken back while a player waits for midnight never leaves the server", async (t) => {
  const b = await backstage(t, CHICAGO.at - 3_600_000), { body } = await b.send(DANA); await until(() => b.store.get(body.id).air);
  b.clock.t = CHICAGO.at - 500_000; await b.host.getReady(CHICAGO); b.clock.t = CHICAGO.at - 70_000; await b.host.goOnAir(CHICAGO); const { zero, parts } = b.store.show(31); b.clock.t = CHICAGO.at - (zero + 10) * 1000;
  let n = 0; const read = (async () => { for await (const c of (await fetch(`${b.base}/sound/31.mp3`)).body) n += c.length; })(); await until(() => n > 0);
  assert.equal((await b.call(`/api/messages/${body.id}`, { method: "DELETE", headers: { "X-Key": body.key } })).code, 200); b.clock.t = CHICAGO.at + 1;
  await assert.rejects(read); assert.ok(n <= parts.find((p) => p.id).at * 7000); await until(() => b.host.whole(31)); assert.equal((await b.call("/sound/31.mp3")).code, 200, "the next request gets the clean one");
});
test("a household is one address, or half of a long one, and never an address from inside", () => {
  for (const ip of ["", null, "nonsense", "1.2.3", "127.0.0.1", "::1", "::", "::ffff:10.0.0.1", "10.2.3.4", "100.64.1.1", "172.20.0.1", "192.168.0.9", "169.254.1.1", "fdaa:0:1::3", "fe80::1", "203.0.113.9, 10.0.0.1"]) assert.equal(household(ip), null, String(ip));
  assert.equal(household("203.0.113.9"), "203.0.113.9"); assert.equal(household("::ffff:203.0.113.9"), "203.0.113.9"); assert.equal(household(" 203.0.113.9 "), "203.0.113.9");
  assert.equal(household("2001:db8:12:34::7"), "2001:db8:12:34"); assert.equal(household("2001:0db8:0012:0034:aaaa:bbbb:cccc:dddd"), "2001:db8:12:34"); assert.equal(household("2001:db8::7"), "2001:db8:0:0");
});
test("a message we wrote ourselves says so everywhere, and nobody else can claim or lose the mark", async (t) => {
  const b = await backstage(t, CHICAGO.at - 3_600_000); assert.deepEqual(examples(b.store), { added: 13, removed: 0 }); assert.equal(examples(b.store).added, 0, "twice is once");
  const real = (await b.send({ ...DANA, from: "Kay", example: true })).body, maya = b.store.at(31).find((g) => g.who === "Maya"); assert.equal(b.store.get(real.id).example, undefined); await until(() => b.store.get(real.id).air);
  assert.equal((await b.call(`/api/messages/${maya.id}`)).body.example, true); assert.equal((await b.call(`/api/messages/${real.id}`)).body.example, false);
  b.clock.t = CHICAGO.at - 500_000; await b.host.getReady(CHICAGO); b.clock.t = CHICAGO.at - 60_000; await b.host.goOnAir(CHICAGO); b.clock.t = CHICAGO.at + 1;
  const parts = (await b.call("/api/shows/31")).body.parts.filter((p) => p.kind === "message"); assert.deepEqual(parts.map((p) => [p.text.split(".")[0], p.example]), [["Dana", true], ["Maya", true], ["Dana", false]]);
  assert.deepEqual((await b.call("/api/shows")).body[0].people.map((g) => [g.who, g.example]), [["Dana", true], ["Maya", true], ["Dana", false]]); assert.equal(examples(b.store, { remove: true }).removed, 13); assert.equal(b.store.count(), 1);
});
test("whoever leaves in the middle of a recording takes the open file with him", async (t) => {
  const b = await backstage(t, CHICAGO.at - 60_000), open = new Set(), was = fs.createReadStream;
  fs.createReadStream = (...a) => { const r = was(...a); open.add(r); r.on("close", () => open.delete(r)); return r; }; syncBuiltinESMExports();
  t.after(() => { fs.createReadStream = was; syncBuiltinESMExports(); });
  b.store.write("shows/31.mp3", Buffer.alloc(8_000_000)); b.store.write("shows/31.json", { n: 31, city: "Chicago", zero: 20, seconds: 40, parts: [{ at: 900, for: 1, kind: "before", text: "x" }] }); b.clock.t = CHICAGO.at + 1000;
  await Promise.all(Array.from({ length: 12 }, () => new Promise((ok, no) => { const r = http.get(`${b.base}/sound/31.mp3`, (res) => { res.once("data", () => { r.destroy(); ok(); }); }); r.on("error", () => ok()); setTimeout(no, 5000).unref(); })));
  await until(() => open.size === 0); assert.equal(open.size, 0);
});

test("a voice service that is away for the whole ten minutes does not stop the countdown", async (t) => {
  let away = false; const voice = async () => { if (away) throw new Error("503"); return wav(); };
  const b = await backstage(t, CHICAGO.at - 4 * 60_000, { voice, line: "Chicago. I left a cuff on the floor and it has not written." }), keep = b.store.path("count");
  const laid = await stock({ keep, speak: voice }); assert.equal(laid.have, laid.of); assert.ok(laid.of > 38 * 2);
  const g = (await b.send(DANA)).body; await until(() => b.store.get(g.id).air !== undefined);
  away = true; b.clock.t = CHICAGO.at - 120_000; await b.host.getReady(CHICAGO); // too late to wait for the voice
  b.clock.t = CHICAGO.at - 60_000; await b.host.goOnAir(CHICAGO);
  const s = b.store.show(31); assert.equal(s.spare, true); assert.equal(s.parts.filter((p) => p.kind === "count").length, 10); assert.equal(s.parts.filter((p) => p.kind === "message").length, 0); assert.match(s.log.at(-1).bad[0], /voice did not answer/);
  away = false; b.clock.t = CHICAGO.at + 60_000; await b.host.catchUp(); await until(() => b.store.has(`said/${g.id}.mp3`)); // made up for as soon as the voice is back
});

test("one message that cannot be spoken does not hold up the others", async (t) => {
  const voice = async (text) => { if (text.includes("Broken")) throw new Error("503"); return wav(); };
  const b = await backstage(t, CHICAGO.at - 4 * 60_000, { voice, line: "Chicago. I left a cuff on the floor and it has not written." });
  const a = (await b.send(DANA)).body, x = (await b.send({ ...DANA, who: "Broken" })).body; await until(() => [a, x].every((g) => b.store.get(g.id).air !== undefined));
  await b.host.getReady(CHICAGO); b.clock.t = CHICAGO.at - 60_000; await b.host.goOnAir(CHICAGO);
  const s = b.store.show(31); assert.equal(s.spare, false); assert.equal(s.parts.filter((p) => p.kind === "message").length, 1); assert.equal(s.more, 1);
});

const never = () => new Promise(() => {}), PLAIN = "Chicago. I left a cuff on the floor and it has not written.";
test("a voice that never answers cannot hold up the countdown", { timeout: 20_000 }, async (t) => {
  let hang = false; const voice = async () => (hang ? never() : wav());
  const b = await backstage(t, CHICAGO.at - 4 * 60_000, { voice, line: PLAIN }), g = (await b.send(DANA)).body; await until(() => b.store.get(g.id).air !== undefined);
  await b.host.getReady(CHICAGO); hang = true; b.clock.t = CHICAGO.at - 48_000; const t0 = Date.now(); await b.host.goOnAir(CHICAGO); assert.ok(Date.now() - t0 < 9000, `${Date.now() - t0} ms`);
  const s = b.store.show(31); assert.equal(s.parts.filter((p) => p.kind === "count").length, 10); assert.equal(s.parts.filter((p) => p.kind === "message").length, 0); assert.equal(s.more, 1);
  const keep = b.store.path("count"); await stock({ keep, speak: async () => wav() });
  const p = await prepare(31, { keep, speak: never, ask: async () => ({ before: PLAIN, after: "Happy New Year, Chicago.", diary: "Quiet." }), patience: 0, least: 300 }); assert.equal(p.script.spare, true); assert.equal(p.sound.count.length, 10);
});

test("a recording that is on the disk already goes on the show after a restart", async (t) => {
  let asked = 0; const b = await backstage(t, CHICAGO.at - 4 * 60_000, { voice: async () => (asked++, wav()), line: PLAIN }), g = (await b.send(DANA)).body; await until(() => b.store.get(g.id).air !== undefined);
  await b.host.recordMessage(b.store.get(g.id)); const again = makeHost({ store: b.store, clock: b.clock, speak: async () => wav(), judge: async () => ({ air: true }), ask: async () => ({ before: PLAIN, after: "Happy New Year, Chicago. That was it.", diary: "Quiet." }), log() {} });
  await again.getReady(CHICAGO); b.clock.t = CHICAGO.at - 60_000; await again.goOnAir(CHICAGO); const s = b.store.show(31); assert.equal(s.parts.filter((p) => p.kind === "message").length, 1); assert.equal(s.more, 0);
});

test("a message is recorded once, however many times it is asked for", async (t) => {
  const said = {}, voice = async (x) => { if (/^Sam (has|is) /.test(x)) { const k = /note (\w+)/.exec(x)[1]; said[k] = (said[k] ?? 0) + 1; await new Promise((r) => setTimeout(r, 2600)); } return wav(); };
  const b = await backstage(t, CHICAGO.at - 4 * 60_000, { voice, line: PLAIN }), names = ["ash", "birch", "cedar", "elm", "fir", "hazel", "larch", "maple", "oak", "pine"];
  for (const k of names) assert.ok(b.host.accept({ ...DANA, word: `note ${k}`, quiet: false }), k); await until(() => b.store.at(31).every((g) => g.air !== undefined)); await b.host.getReady(CHICAGO);
  b.clock.t = CHICAGO.at - 48_000; await b.host.goOnAir(CHICAGO); assert.ok(b.store.show(31).parts.filter((p) => p.kind === "message").length < 10); // the wait ended before all ten were in
  await until(() => b.store.at(31).every((g) => b.store.has(`said/${g.id}.mp3`))); await new Promise((r) => setTimeout(r, 300)); assert.deepEqual(names.map((k) => said[k]), names.map(() => 1));
});

test("a shared link has a picture with a full address", async (t) => {
  const b = await backstage(t, CHICAGO.at - 3_600_000);
  for (const p of ["/", "/app", "/m/abcdefghij"]) { const r = await fetch(b.base + p, { headers: { "X-Forwarded-Proto": "https" } }), x = await r.text(), img = /og:image" content="([^"]+)"/.exec(x)[1]; assert.match(img, /^https:\/\/127\.0\.0\.1:\d+\/img\/og\.jpg$/, p); assert.equal(Number(r.headers.get("content-length")), Buffer.byteLength(x)); }
  const h = await fetch(b.base + "/", { method: "HEAD" }); assert.equal(h.status, 200); assert.equal(await h.text(), "");
  const again = await fetch(b.base + "/", { headers: { "If-Modified-Since": h.headers.get("last-modified") } }); assert.equal(again.status, 304);
});
