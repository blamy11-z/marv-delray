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

const SHOW = { n: 31, city: "Chicago", hour: 20, left: 877, spare: false, model: "a model", diary: "Lost a cuff.", parts: [{ kind: "before", text: "Chicago." }, { kind: "count", text: "10" }, { kind: "after", text: "Happy New Year, Chicago." }] };
const env = { MARV_BOX_URL: "http://box.test" }, fresh = () => { const s = openStore(mkdtempSync(join(tmpdir(), "marv-"))); s.write("shows/31.json", SHOW); s.write("shows/31.mp3", Buffer.from("sound")); return s; };

test("every midnight goes to Box once, sound and words", async () => {
  const s = fresh(), seen = [], fetch = async (u, i) => { seen.push([u, i.body instanceof FormData ? JSON.parse(i.body.get("attributes")).name : JSON.parse(i.body).name]); return new Response(JSON.stringify({ id: "77" }), { status: 201 }); };
  assert.deepEqual(await archive(s, { env, fetch }), [31]); assert.deepEqual(seen.map((x) => x[1]), ["Marv Delray, New Year 2027", "31 Chicago.mp3", "31 Chicago.txt"]);
  assert.deepEqual(await archive(s, { env, fetch }), []); assert.equal(seen.length, 3);
});
test("a folder and a file that are already there are not a problem", async () => {
  const s = fresh(), fetch = async (u) => (/files\/56/.test(u) ? new Response('{"entries":[{"id":"56"}]}', { status: 201 }) : new Response(u.endsWith("/folders") ? '{"type":"error","status":409,"context_info":{"conflicts":[{"type":"folder","id":"55"}]}}' : '{"status":409,"context_info":{"conflicts":{"type":"file","id":"56"}}}', { status: 409 }));
  assert.deepEqual(await archive(s, { env, fetch }), [31]); assert.equal(s.read("box.json").folder, "55");
});
test("when a message was taken back, a new version takes the place of the copy in Box", async () => {
  const s = fresh(), seen = []; let id = 70; const fetch = async (u, i) => { seen.push(new URL(u).pathname); return new Response(JSON.stringify(u.endsWith("/folders") ? { id: "9" } : { entries: [{ id: String(id++) }] }), { status: 201 }); };
  await archive(s, { env, fetch }); s.write("shows/31.json", { ...SHOW, rev: 1 }); assert.deepEqual(await archive(s, { env, fetch }), [31]); await archive(s, { env, fetch }); assert.deepEqual(seen, ["/2.0/folders", "/api/2.0/files/content", "/api/2.0/files/content", "/api/2.0/files/70/content", "/api/2.0/files/71/content"]);
});
test("when Box is down nothing is marked as put away", async () => { const s = fresh(); await assert.rejects(archive(s, { env, fetch: async () => new Response("no", { status: 503 }) }), /box 503/); assert.equal(s.read("box.json")?.revs, undefined); });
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
