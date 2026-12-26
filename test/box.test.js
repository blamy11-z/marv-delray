import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { archive, sheet, title } from "../agent/box.js";
import { tick, wanted } from "../agent/tick.js";
import { store as openStore } from "../agent/store.js";
import { NIGHT } from "../agent/night.js";
import { ffmpeg, mp3 } from "../agent/voice.js";

const SHOW = { n: 31, city: "Chicago", hour: 20, left: 877, spare: false, model: "a model", diary: "Lost a cuff.", parts: [{ kind: "before", text: "Chicago.", at: 0, for: 0.5 }, { kind: "count", text: "10", at: 0.8, for: 0.2 }, { kind: "after", text: "Happy New Year, Chicago.", at: 1.2, for: 0.8 }, { kind: "message", id: "abc", text: "Dana. Sam says: the lamp.", at: 3, for: 1 }] };
const MP3 = await mp3(Float32Array.from({ length: 24000 * 4 }, (_, i) => Math.sin(i / 12) * 0.3));
const env = { MARV_BOX_URL: "http://box.test" }, fresh = () => { const s = openStore(mkdtempSync(join(tmpdir(), "marv-"))); s.write("shows/31.json", SHOW); s.write("shows/31.mp3", MP3); return s; };

test("every midnight goes to Box once, sound and words", async () => {
  const s = fresh(), seen = [], fetch = async (u, i) => { seen.push([u, i.body instanceof FormData ? JSON.parse(i.body.get("attributes")).name : JSON.parse(i.body).name]); return new Response(JSON.stringify({ id: "77" }), { status: 201 }); };
  assert.deepEqual(await archive(s, { env, fetch }), [31]); assert.deepEqual(seen.map((x) => x[1]), ["Marv Delray, New Year 2027", "31 Chicago.mp3", "31 Chicago.txt"]);
  assert.deepEqual(await archive(s, { env, fetch }), []); assert.equal(seen.length, 3);
});
test("a folder and a file that are already there are not a problem", async () => {
  const s = fresh(), fetch = async (u) => (new Response(u.endsWith("/folders") ? '{"type":"error","status":409,"context_info":{"conflicts":[{"type":"folder","id":"55"}]}}' : '{"status":409,"context_info":{"conflicts":{"type":"file","id":"56"}}}', { status: 409 }));
  assert.deepEqual(await archive(s, { env, fetch }), [31]); assert.equal(s.read("box.json").folder, "55");
});
test("what people wrote never leaves for Box, not in the text and not in the sound", async () => {
  const s = fresh(), got = {}; const fetch = async (u, i) => { if (i.body instanceof FormData) got[JSON.parse(i.body.get("attributes")).name] = Buffer.from(await i.body.get("file").arrayBuffer()); return new Response('{"id":"9"}', { status: 201 }); };
  await archive(s, { env, fetch }); assert.doesNotMatch(got["31 Chicago.txt"].toString(), /Dana|lamp/); assert.match(got["31 Chicago.txt"].toString(), /Happy New Year, Chicago/);
  const pcm = await ffmpeg(["-f", "mp3", "-i", "pipe:0", "-f", "s16le", "-ar", "24000", "-ac", "1", "pipe:1"], got["31 Chicago.mp3"]); assert.ok(pcm.length / 48000 < 2.8, `${pcm.length / 48000} s, the message starts at 3 s`);
});
test("when Box is down nothing is marked as put away", async () => { const s = fresh(); await assert.rejects(archive(s, { env, fetch: async () => new Response("no", { status: 503 }) }), /box 503/); assert.equal(s.read("box.json")?.done, undefined); });
test("the sheet reads like a page and the names are safe for a folder", () => { assert.match(sheet(SHOW), /Hour 20\. 877 of 3,800/); assert.doesNotMatch(sheet(SHOW), /\b10\r/); assert.equal(title(31), "31 Chicago"); assert.equal(title(1), "01 Kiritimati"); });
test("the four minutes of the automation reach all 38 midnights, each ten minutes before", () => {
  for (const m of NIGHT) { const t = new Date(m.at - 600_000); assert.ok([5, 20, 35, 50].includes(t.getUTCMinutes()), m.city); assert.equal(wanted({ now: +t }), m); }
  assert.equal(wanted({ now: NIGHT[0].at - 3_600_000 }), null);
});
test("the tick stays until the midnight is over", async (t) => {
  const m = NIGHT[30]; let now = m.at - 300_000; const s = http.createServer((q, r) => { r.end(JSON.stringify({ now, speed: 1, shows: now > m.at ? [31] : [] })); now += 100_000; }); await new Promise((r) => s.listen(0, "127.0.0.1", r)); t.after(() => s.close());
  const said = []; process.env.MARV_BOX_URL = "http://127.0.0.1:1"; t.after(() => delete process.env.MARV_BOX_URL); await tick({ base: `http://127.0.0.1:${s.address().port}`, pause: 5, log: (x) => said.push(x), store: fresh() });
  assert.equal(said[0], "up for Chicago"); assert.equal(said[1], "Chicago is done"); assert.match(said[2], /^Box: /);
});
test("Box may be away for a minute: the wake-up call tries again, and does not try for ever", async (t) => {
  const s = http.createServer((q, r) => { r.setHeader("Content-Type", "application/json"); r.end(JSON.stringify({ now: NIGHT[3].at + 7 * 60_000, speed: 1, shows: [] })); }); await new Promise((r) => s.listen(0, "127.0.0.1", r)); t.after(() => s.close());
  const run = async (fails) => { let n = 0; const said = []; await tick({ base: `http://127.0.0.1:${s.address().port}`, pause: 2, log: (x) => said.push(x), store: {}, put: async () => { if (++n <= fails) throw new Error("box 500: oauth_unreachable"); return [4]; } }); return { n, said: said.join("\n") }; };
  const a = await run(2); assert.equal(a.n, 3); assert.match(a.said, /put away in Box: 4/); assert.equal((await run(99)).n, 6);
});
