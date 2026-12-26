import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { NIGHT, START, END, HOURS, SEQUINS, EVERY, clock, fallen, last, midnightOf, mode, newYearIn, next } from "../agent/night.js";
import { spare, write } from "../agent/script.js";
import { breaths } from "../agent/voice.js";
import { inRow } from "../agent/sound.js";
import { STAGES, filters, wear } from "../agent/wear.js";
import { numbers } from "../agent/numbers.js";
import { PLACES } from "../agent/show.js";
import { said, spoken, taken } from "../web/js/words.js";
import { check, checkMessage, repeated, worn } from "../agent/check.js";

test("there are exactly 38 different midnights, 26 hours from first to last", () => {
  assert.equal(NIGHT.length, 38); assert.equal(new Set(NIGHT.map((m) => m.at)).size, 38); assert.equal(HOURS, 26);
  assert.equal(NIGHT[0].city, "Kiritimati"); assert.equal(NIGHT[29].city, "New York"); assert.equal(NIGHT[37].city, "Baker Island");
  for (let i = 1; i < 38; i++) assert.ok(NIGHT[i].at > NIGHT[i - 1].at);
});
test("every midnight is the real start of 2027 in its own zone", () => { for (const m of NIGHT) assert.equal(newYearIn(m.zone), m.at, m.city); });
test("no zone on Earth is missing: every IANA zone lands on one of the 38", () => {
  const seen = new Set();
  for (const z of Intl.supportedValuesOf("timeZone")) { const m = midnightOf(z); assert.ok(m, z); seen.add(m.n); }
  assert.equal(seen.size, 37); // the 38th is Baker Island, where nobody lives and which has no zone name of its own
});
test("a visitor's zone finds the visitor's midnight, nonsense finds nothing", () => { assert.equal(midnightOf("America/Detroit").city, "New York"); assert.equal(midnightOf("America/Phoenix").city, "Denver"); assert.equal(midnightOf("Mars/Olympus"), null); });
test("one sequin falls every 24.6 seconds and none is left at the end", () => { assert.equal(Math.round(EVERY / 100) / 10, 24.6); assert.equal(fallen(START - 5), 0); assert.equal(fallen(END), SEQUINS); assert.equal(fallen(END + 9e9), SEQUINS); });
test("next, last and mode at the edges", () => { assert.equal(next(START - 1).n, 1); assert.equal(next(START).n, 2); assert.equal(last(START).n, 1); assert.equal(last(START - 1), null); assert.equal(next(END), null); assert.equal(mode(START - 1), "before"); assert.equal(mode(START), "live"); assert.equal(mode(END + 11 * 60_000), "after"); });
test("a rehearsal runs the same night faster and maps back to real time", () => {
  let now = Date.parse("2026-12-29T18:00:00Z"); const c = clock({ start: "2026-12-29T18:00:00Z", speed: 39, now: () => now });
  assert.equal(c.now(), START); now += 40 * 60_000; assert.equal(c.now(), END); assert.equal(c.real(END), now); assert.throws(() => clock({ start: "soon" }));
});
test("he only gets more tired", () => { let p = wear(START); assert.equal(p.left, 3800); for (const m of NIGHT.slice(1)) { const w = wear(m.at); assert.ok(w.left < p.left && w.voice.tempo < p.voice.tempo && w.voice.semitones < p.voice.semitones && STAGES.indexOf(w.stage) >= STAGES.indexOf(p.stage)); p = w; } assert.equal(p.left, 0); assert.equal(p.stage.name, "lining"); assert.match(filters(p.voice), /atempo=0\.\d+|atempo=1/); });
test("numbers are read in digits and in words", () => {
  assert.deepEqual(numbers("my thirtieth midnight, 1,023 sequins and thirty-eight cities"), [1023, 30, 38]);
  assert.deepEqual(numbers("one thousand and twenty-three left"), [1023]); assert.deepEqual(numbers("three thousand eight hundred"), [3800]);
  assert.deepEqual(numbers("in eighteen eighty-three, and in twenty twenty-seven"), [1883, 2027]); assert.deepEqual(numbers("two million people, 3 thousand hats"), [3000, 2000000]); assert.deepEqual(numbers("give me one second, no one saw"), []); assert.deepEqual(numbers("twenty seconds, forty-five minutes"), [20, 45]); assert.deepEqual(numbers("five, four, three"), [5, 4, 3]);
});
const ctx = { n: 30, city: "New York", country: "United States", left: 1023, hour: 19, facts: ["The ball in Times Square weighs 11,875 pounds."], guests: [{ who: "Priya", from: "Ann", word: "Run 5 miles" }], diary: ["Lost a sleeve somewhere over Paris."], needCity: true };
test("a true line goes on air", () => { for (const s of ["New York, hello. This is my thirtieth midnight tonight. I have a thousand sequins and Priya.", "New York! Nineteen hours awake, eight cities to go. Somewhere over Paris I lost a sleeve."]) assert.deepEqual(check(s, ctx), []); });
test("invented numbers, places, humans and stage directions do not", () => {
  assert.match(check("New York, there are 9 million of you.", ctx).join(), /number 9000000/); assert.match(check("New York, London sends its love.", ctx).join(), /names London/);
  assert.match(check("New York, I'm a real person, trust me.", ctx).join(), /human/); assert.match(check("[laughs] New York!", ctx).join(), /stage/); assert.match(check("Hello, everyone.", ctx).join(), /never says New York/);
  assert.match(check("New York, it is 11:58.", ctx).join(), /clock/); assert.equal(check("", ctx)[0], "it is empty"); assert.match(check("New York " + "la ".repeat(80), ctx).join(), /words long/);
});
const NY = { city: "New York", zone: "America/New_York" }, SAM = { from: "Sam", fromCity: "Tokyo", fromZone: "Asia/Tokyo" };
test("messages are cleaned or refused", () => {
  assert.deepEqual(checkMessage({ who: "  Mary  Ann ", city: "St. John's", zone: "America/St_Johns", ...SAM, word: "Call me\non Sunday", quiet: 1 }).message, { who: "Mary Ann", city: "St. John's", zone: "America/St_Johns", ...SAM, word: "Call me on Sunday", quiet: true });
  assert.ok(checkMessage({ who: "José", ...NY }).message); assert.equal(checkMessage({ who: "José", ...NY, word: "hi" }).message.word, "");
  for (const g of [{ who: "" }, { who: "x".repeat(25) }, { who: "Bob<script>" }, { who: "Al", zone: "Mars/X" }, { who: "Al", ...SAM, fromZone: "" }, { who: "Al", ...SAM, word: "visit www.spam.com" }, { who: "Al", ...SAM, word: "call 555 123 4567" }, { who: "Al", ...SAM, word: "fuck it" }, { who: "Al", ...SAM, word: "a".repeat(121) }]) assert.ok(checkMessage({ ...NY, ...g }).error, JSON.stringify(g));
  assert.ok(checkMessage({ ...NY, who: "Al", ...SAM, word: "See you January 3 at 10" }).message);
});
test("a silent model is asked again while there is time, a wrong one three times", async () => {
  const chicago = NIGHT[30], show = { m: chicago, place: null, w: wear(chicago.at), guests: [], diary: [] }, good = { before: "Chicago, hello. I left a sleeve in the hall.", after: "Happy New Year, Chicago.", diary: "Chicago kept my sleeve." };
  let asked = 0; const late = async () => { if (++asked < 6) throw new Error("busy"); return good; };
  const a = await write(show, { ask: late, patience: 2000, pause: 5 }); assert.equal(a.spare, false); assert.equal(asked, 6);
  asked = 0; assert.equal((await write(show, { ask: late, pause: 5 })).spare, true); assert.equal(asked, 3, "without time he does not wait");
  asked = 0; const never = async () => { asked++; throw new Error("busy"); }, dead = await write(show, { ask: never, patience: 112, pause: 25 });
  assert.equal(dead.spare, true); assert.ok(asked >= 3 && asked <= 6, `${asked} calls, one for every pause and none in between`);
  asked = 0; assert.ok((await write(show, { ask: never, patience: 120, pause: 2 })).log.length <= 13, "the log stays short");
  asked = 0; const wrong = async () => (asked++, { ...good, before: "Chicago, I counted 9,999 hats." }); assert.equal((await write(show, { ask: wrong, patience: 2000, pause: 5 })).spare, true); assert.equal(asked, 3);
});
test("the spare lines pass the same check as the model, in every city, and neighbours never get the same one", () => {
  let last = "";
  for (const m of NIGHT) {
    const w = wear(m.at), s = spare({ m, w }), ctx = { n: m.n, city: m.city, left: w.left, hour: w.hour, facts: [], guests: [], diary: [] };
    assert.deepEqual(check(s.before, { ...ctx, needCity: true, max: 62 }), [], m.city); assert.deepEqual(check(s.after, { ...ctx, needCity: true, needWish: true, max: 34 }), [], m.city); assert.deepEqual(check(s.diary, { ...ctx, max: 22 }), [], m.city);
    const plain = s.before.replaceAll(m.city, ""); assert.notEqual(plain, last, m.city); last = plain;
  }
});
test("he may not borrow a country, a state, a pulse or a hand", () => {
  const ctx = { n: 9, city: "Tokyo", country: "Japan", left: 2600, hour: 9, facts: ["The first clock tower in Ginza was built in 1894."], guests: [], diary: [] }, no = (t, why) => assert.match(check(t, ctx).join(), why, t);
  no("Tokyo, Ohio sends its love.", /names Ohio/); no("Tokyo, Peru sends its love.", /names Peru/); no("Tokyo, Osaka sends its love.", /names Osaka/); no("Tokyo. I am a real live human being.", /human/); no("Tokyo. I checked my pulse this morning.", /human/); no("Tokyo. I have a sequin in my teeth.", /no body/);
  assert.deepEqual(check("Tokyo. Nice to see you, Japan. Ginza, my shoulders are yours.", ctx), []);
});
test("Dick is a name, and only a name", () => { const g = { who: "Dick", city: "Chicago", zone: "America/Chicago", from: "Sam", fromCity: "Tokyo", fromZone: "Asia/Tokyo", word: "Happy new year, old man." }; assert.ok(checkMessage(g).message); assert.ok(checkMessage({ ...g, word: "You are a dick." }).error); });
test("he never tells the same joke twice in one night", async () => {
  const old = ["Happy New Year, Kiritimati. My top button just rolled away."]; assert.equal(repeated("Happy New Year, Chatham Islands. My top button just rolled away!", old), "My top button just rolled away!");
  assert.equal(repeated("Happy New Year, Kiritimati. My left cuff has left.", old), null); assert.equal(repeated("I am here.", ["I am here."]), null, "three words are not a joke yet");
  const m = NIGHT[30], w = wear(m.at), asked = [], ask = async (q) => (asked.push(q), { before: "Chicago. I left a cuff somewhere and it has not written.", after: asked.length > 1 ? "Happy New Year, Chicago. Mind the cuff." : "Happy New Year, Chicago. My top button just rolled away.", diary: "Lost a cuff." });
  const s = await write({ m, place: { facts: [] }, w, guests: [], diary: [], earlier: old }, { ask, pause: 1 }); assert.equal(s.after, "Happy New Year, Chicago. Mind the cuff."); assert.match(s.log[0].bad[0], /already said/);
});
test("he may count his own buttons, but nothing else", () => {
  const ctx = { n: 13, city: "Yangon", country: "Myanmar", left: 2485, hour: 9, facts: ["Yangon's clocks stand half an hour off most of the world."], guests: [], diary: [] }, no = (t) => assert.match(check(t, ctx).join(), /the number/, t);
  for (const t of ["Yangon. My third button left with two loose threads.", "Yangon. Two sleeves, two of my cuffs, one plan.", "Yangon. Your clocks are thirty minutes off. That makes two of us."]) assert.deepEqual(check(t, ctx), [], t);
  no("Yangon. We are thirty-two sequins lighter."); no("Yangon. We are forty two sequins lighter."); no("Yangon. I lost a hundred and two buttons."); no("Yangon. Three temples stand here."); no("Yangon. I have two brothers."); no("Yangon. It took five buttons."); no("Yangon. Forty-five minutes off."); no("Yangon. After my third divorce I stopped.");
});
test("a typed heart and two years are not a link and not a phone number", () => {
  const g = (word) => checkMessage({ who: "Dana", city: "Chicago", zone: "America/Chicago", from: "Sam", fromCity: "Tokyo", fromZone: "Asia/Tokyo", word }).error;
  for (const w of ["I love you <3", "<33", "Best years: 2019 - 2026"]) assert.equal(g(w), undefined, w);
  for (const w of ["call 312 555 0142", "<b>hi</b>", "<script", "see a.com", "2019 - 2026 5550142 now"]) assert.match(g(w), /No links/, w);
});
test("what he has talked about too often rests for a while", () => {
  assert.deepEqual(worn(["My button left.", "Two buttons.", "The hem.", "Nothing."]), ["button"]); assert.deepEqual(worn(["My button left.", "Two buttons.", "a", "b", "c", "d"]), []);
  for (const p of PLACES) assert.ok(p.idea?.length > 60, p.city); assert.equal(new Set(PLACES.map((p) => p.idea)).size, 38);
});
test("he may use the idea, but not read it aloud", () => {
  const p = PLACES[19], ctx = { n: 20, city: p.city, country: p.country, idea: p.idea, facts: p.facts.map((f) => f.text), left: 1900, hour: 14, guests: [], diary: [] };
  assert.match(check("Tehran, hello. You finish it anyway, out of respect, and it turns out to be a compliment.", ctx).join(), /copies/);
  assert.deepEqual(check("Tehran, I’ve lost the start of this sentence. I’m finishing it for you all the same.", ctx), []);
  assert.match(check("Tehran is hard to say through a dry throat.", ctx).join(), /no body/);
});
test("a heart cannot glue two harmless halves into a word he would not read", () => {
  const g = (word) => checkMessage({ who: "Dana", city: "Chicago", zone: "America/Chicago", from: "Sam", fromCity: "Tokyo", fromZone: "Asia/Tokyo", word });
  assert.equal(spoken("Sam says: “I love you <3.”"), "Sam says: I love you."); assert.equal(spoken("Sam says: “<3”"), "Sam says: a heart");
  assert.equal(spoken("sh<3it"), "sh it"); assert.equal(spoken("sh“it"), "sh it"); assert.match(g("kill<3yourself").error, /won’t read/); assert.match(g("kill”yourself").error, /won’t read/); assert.match(g("312“555”0142").error, /No links/); assert.match(g("shit<3").error, /won’t read/); assert.match(g("<3fuck<3").error, /won’t read/); assert.match(g("312<3555<30142 <3 312 555 0142").error, /No links/);
});

test("a name at the start of a line is asked for on its own, so that it cannot be swallowed", async () => {
  assert.deepEqual(breaths("Dana. Sam has been in 2027 for fifteen hours. It’s fine.", "Dana"), ["Dana.", "Sam has been in 2027 for fifteen hours. It’s fine."]);
  assert.deepEqual(breaths("St. John’s. The sun gets here first.", "St. John's"), ["St. John’s.", "The sun gets here first."]);
  assert.deepEqual(breaths("Rio de Janeiro. Two million people.", "Rio de Janeiro"), ["Rio de Janeiro.", "Two million people."]);
  assert.deepEqual(breaths("Sam J. Leah is still in 2026.", "Sam J."), ["Sam J.", "Leah is still in 2026."]);
  assert.deepEqual(breaths("Hello. This is the jacket."), ["Hello.", "This is the jacket."]);
  for (const [t, n] of [["Happy New Year, Chicago. Mind the cuff.", "Chicago"], ["Ten.", ""], ["St. John's, good evening. I kept a button.", "St. John's"], ["Mr. John Paul Lee sends his regards.", ""], ["J. R. R. sat here.", ""], ["Danapoint. Yes.".slice(0, 10), "Dana"]]) assert.deepEqual(breaths(t, n), [t]);
  const x = inRow([new Float32Array(100).fill(0.5), new Float32Array(50).fill(0.2)], 0.01); assert.equal(x.length, 100 + 240 + 50); assert.equal(x[120], 0); assert.ok(Math.abs(x[340] - 0.2) < 1e-6);
});

test("a name that ends in a full stop gets no second one, and a message of hearts is a heart", () => {
  const g = { who: "Sam Jr.", city: "Chicago", zone: "America/Chicago", from: "Lee J.", fromCity: "Tokyo", fromZone: "Asia/Tokyo", word: "<3 <3" };
  for (const t of [said(g), taken(g), said({ ...g, word: "" }), taken({ ...g, from: "" })]) assert.doesNotMatch(t, /\.\./, t);
  assert.match(said(g), /^Sam Jr\. Lee J\. has been/); assert.match(spoken(said(g)), /says: a heart$/); for (const w of ["<3", "<3.", "<3 <3!"]) assert.match(spoken(said({ ...g, word: w })), /a heart$/, w); assert.match(spoken(said({ ...g, word: "miss you <3" })), /miss you\.$/);
});

test("a diary line that repeats itself does not cost him the lines he says", async () => {
  const m = NIGHT[30], show = { m, place: { facts: [] }, w: wear(m.at), guests: [], diary: ["Admired the stubborn clocks."], earlier: [] }, line = { before: "Chicago. I left a cuff somewhere and it has not written.", after: "Happy New Year, Chicago. Mind the cuff.", diary: "Admired the stubborn clocks." };
  const s = await write(show, { ask: async () => ({ ...line }), pause: 1 }); assert.equal(s.spare, false); assert.equal(s.before, line.before); assert.equal(s.log.length, 3); assert.notEqual(s.diary, line.diary);
  assert.deepEqual(check(s.diary, { n: m.n, city: m.city, left: 900, hour: 20, facts: [], guests: [], diary: [], max: 22 }), []);
  assert.equal((await write(show, { ask: async () => ({ ...line, before: "Chicago. 77 cuffs." }), pause: 1 })).spare, true);
});

test("he does not say the same sentence before midnight and after it", async () => {
  const m = NIGHT[32], asked = [], kind = "I never figured show business had that kind of kindness in it.", ask = async (q) => (asked.push(q), { before: `Los Angeles, hello. The horses get a day off. ${kind}`, after: asked.length > 1 ? "Happy New Year, Los Angeles. Ask the horses." : `Happy New Year, Los Angeles. ${kind}`, diary: "Los Angeles was kind to the horses." });
  const s = await write({ m, place: { facts: [] }, w: wear(m.at), guests: [], diary: [], earlier: [] }, { ask, pause: 1 }); assert.equal(s.after, "Happy New Year, Los Angeles. Ask the horses."); assert.match(s.log[0].bad.join(), /after: he already said/);
});

test("he is not talked into insults from other languages, and says so when he cannot read an alphabet", () => {
  const g = (word, more = {}) => checkMessage({ who: "Dana", city: "Chicago", zone: "America/Chicago", from: "Sam", fromCity: "Tokyo", fromZone: "Asia/Tokyo", word, ...more });
  for (const w of ["you pidoras", "ty pidvoras", "suka", "Blyat, call me", "eres un cabrón", "Putain!", "Arschloch", "vaffanculo", "f*ck off", "sh1t year", "go fuck1ng home", "b*tch"]) assert.match(g(w).error ?? "it went through", /won’t read/, w);
  for (const w of ["δικός σου", "明けましておめでとう"]) assert.match(g(w).error ?? "it went through", /alphabet/, w);
  assert.match(g("Hi.", { who: "Δάνα" }).error, /alphabet/); assert.match(g("Hi.", { from: "美咲" }).error, /alphabet/); assert.match(g("Hi.", { quiet: true, who: "Δάνα" }).error, /alphabet/);
  for (const w of ["Sorry about the lamp. Call me when you’re up.", "I love you <3", "Zoë, José and Łukasz say hi.", "¡Feliz año!", "See you in 2027! 🎉", "Computers are hard. Reputation is harder.", "Pass the pizza, Peter."]) assert.equal(g(w).error, undefined, w);
  for (const who of ["Siobhán", "Søren", "Nguyễn", "Hui", "Huy", "Dick", "Pedro", "Isolde"]) assert.equal(g("Hi.", { who }).error, undefined, who);
});
test("every city people can pick gets past the checks", () => {
  const d = JSON.parse(readFileSync(new URL("../web/data/cities.json", import.meta.url), "utf8")); assert.ok(d.cities.length > 7000);
  const no = d.cities.filter(([, , , z]) => midnightOf(d.zones[z])).map(([city, , , z]) => [city, checkMessage({ who: "Dana", city, zone: d.zones[z], from: "", word: "" }).error]).filter(([, e]) => e); assert.deepEqual(no, []);
});
