// The whole backstage with a fake voice and a fake writer: messages, secrets, limits, and what happens at midnight.
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, existsSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { store as openStore } from "../agent/store.js";
import { host as makeHost, LAST_CALL } from "../agent/host.js";
import { serve } from "../agent/server.js";
import { say } from "../agent/voice.js";
import { NIGHT } from "../agent/night.js";

const wav = (loud = 9000, s = 0.5) => { const n = Math.round(s * 24000), b = Buffer.alloc(44 + n * 2); b.write("RIFF", 0); b.writeUInt32LE(36 + n * 2, 4); b.write("WAVEfmt ", 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(24000, 24); b.writeUInt32LE(48000, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write("data", 36); b.writeUInt32LE(n * 2, 40); for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(Math.sin(i / 12) * loud), 44 + i * 2); return b; };
const speak = async () => wav();
const DANA = { who: "Dana", city: "Chicago", zone: "America/Chicago", from: "Sam", fromCity: "Tokyo", fromZone: "Asia/Tokyo", word: "Sorry about the lamp.", quiet: false };
/** A backstage whose clock stands where the test puts it. */
async function backstage(t, at, { judge = async () => ({ air: true }), ...limits } = {}) {
  const dir = mkdtempSync(join(tmpdir(), "marv-")), clock = { t: at, speed: 1, rehearsal: true, now() { return this.t; }, real: (x) => x }, store = openStore(dir);
  const host = makeHost({ store, clock, speak, judge, log() {}, ask: async () => ({ before: "Chicago. I left a cuff in Denver and it has not written.", after: "Happy New Year, Chicago. Mind the cuff.", diary: "Lost a cuff." }) });
  const s = serve({ store, host, clock, ...limits }); await new Promise((r) => s.listen(0, "127.0.0.1", r)); t.after(() => s.close());
  const base = `http://127.0.0.1:${s.address().port}`, call = async (p, o) => { const r = await fetch(base + p, o); return { code: r.status, body: await r.json().catch(() => null), type: r.headers.get("content-type") }; };
  return { dir, clock, store, host, call, send: (g) => call("/api/messages", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(g) }) };
}
const until = async (f) => { for (let i = 0; i < 100; i++) { if (f()) return; await new Promise((r) => setTimeout(r, 50)); } throw new Error("it never happened"); };
const CHICAGO = NIGHT[30];

test("the words stay secret until that midnight, and then the link plays them", async (t) => {
  const b = await backstage(t, CHICAGO.at - 3_600_000), sent = await b.send(DANA); assert.equal(sent.code, 201); assert.equal(sent.body.late, false);
  const early = (await b.call(`/api/messages/${sent.body.id}`)).body; assert.equal(early.who, "Dana"); for (const k of ["word", "text", "sound", "key"]) assert.equal(early[k], undefined, `${k} is out too early`);
  assert.equal((await b.call(`/said/${sent.body.id}.mp3`)).code, 404);
  b.clock.t = CHICAGO.at - 500_000; await b.host.getReady(CHICAGO); b.clock.t = CHICAGO.at - LAST_CALL + 1000; await b.host.goOnAir(CHICAGO);
  assert.equal((await b.call(`/api/messages/${sent.body.id}`)).body.text, undefined); assert.equal((await b.call("/api/shows/31")).code, 404, "the show is given out only a minute before");
  b.clock.t = CHICAGO.at + 1; const late = (await b.call(`/api/messages/${sent.body.id}`)).body; assert.match(late.text, /fifteen hours/); assert.equal(late.key, undefined);
  const show = (await b.call("/api/shows/31")).body; assert.equal(show.parts.filter((p) => p.kind === "count").length, 10); assert.ok(show.parts.some((p) => p.kind === "message"));
  const zero = show.parts.find((p) => p.text === "10").at + 10; assert.ok(Math.abs(zero - show.zero) < 0.02, "ten is said ten seconds before zero");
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
  await until(() => b.store.get(body.id).quiet); assert.equal((await b.call(`/api/messages/${body.id}`)).body.onAir, false);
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
