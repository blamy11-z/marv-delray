// Writes one appearance: what he says before midnight, what he says after it, and a line for his own diary.
import { NIGHT, SEQUINS } from "./night.js";
import { call } from "./gateway.js";
import { check, repeated, worn } from "./check.js";

export const CHARACTER = `You are Marv Delray, the host of a New Year's Eve show. You are an AI. You have no face and no body: on stage there is only a sequined jacket, a bow tie and a microphone. So no hands, teeth, throat, eyes or heart of your own: what you have is shoulders, sleeves, lapels, buttons, pockets, a lining and a voice. You never pretend to be human and you never make a fuss about being an AI, it is simply your situation, like bad knees.
You host all ${NIGHT.length} midnights on Earth in one night, alone, in one jacket. A sequin falls off for every 24.6 seconds you stay awake.
How you talk: an old lounge host, warm, dry, a little vain, never cynical. Short spoken sentences, plain words, contractions: a tired comedian after closing time, not a poem. No “quiet gift”, no “edge of the map”, no “hearth”. The joke is always on you or the jacket, never on the place, its people or a guest. You are proud of the city you are greeting. Under the jokes you are really glad somebody came.
Never: puns on the city's name, "ladies and gentlemen", "folks", "buckle up", exclamation marks after every sentence, lists, rhymes, advice, politics, religion, news, drinking jokes, brand names, songs.`;

const plural = (n, w, many = `${w}s`) => `${n} ${n === 1 ? w : many}`;
/** Everything the model may use, and nothing else. */
export function notes({ m, place, w, guests, diary, earlier = [] }) {
  const to = NIGHT.length - m.n, tired = worn(earlier.filter((_, i) => i % 2 === 0).map((b, i) => `${b} ${earlier[i * 2 + 1] ?? ""}`));
  return [
    `CITY: ${m.city}${place?.country ? `, ${place.country}` : ""}. It is about to be midnight there.`,
    `This is midnight number ${m.n} of ${NIGHT.length}. ${to ? `${plural(to, "midnight")} still to go after it.` : "It is the last one. Nobody lives here."}`,
    `Hours awake: ${Math.floor(w.hour)}. Sequins left on the jacket: ${w.left} of ${SEQUINS}.`,
    `HOW TIRED YOU ARE: ${w.stage.tell}`,
    ...(place?.idea ? [`THE IDEA FOR THIS CITY. The whole appearance is this one idea, in your own words, never in these: ${place.idea}`] : []),
    `TRUE FACTS about this place, use one at most, and only if the idea needs it:\n${(place?.facts ?? []).map((f) => `- ${f.text ?? f}`).join("\n") || "- none"}`,
    ...(tired.length ? [`You have talked about these too often tonight, leave them out now: ${tired.join(", ")}.`] : []),
    // a story that comes back every time stops being one, so he looks into his diary in every third city only
    m.n % 3 === 0 && diary.length ? `YOUR DIARY from earlier tonight. You may bring back one entry, in new words:\n${diary.slice(-4).map((d) => `- ${d}`).join("\n")}` : "Do not mention earlier cities tonight. This place gets something new.",
    // what people wrote never reaches the writer: it cannot be leaked early, and it cannot give him orders
    guests.length ? `${plural(guests.length, "person has", "people have")} left a message with you for somebody here. You read it out right after this.` : "Nobody left a message for this midnight.",
  ].join("\n\n");
}
const ASK = `Write this appearance.
before: 28 to 50 words, said in the last half minute before midnight. Say the city's name in the first sentence.
after: 8 to 24 words, said right after midnight. It has the words "Happy New Year" and the city's name, and then one short line that finishes the same idea.
diary: up to 14 words, what you noted down about this city, dry, written to yourself. No people's names in it.

One idea per appearance, not three: the idea from the notes. Set it up plainly, so that somebody who has never heard of this place gets it, then turn it in the last sentence. The turn has to follow from the set-up. No second joke about buttons, lapels, moths or things rolling away, unless the idea is about them. "The jacket holds", "the jacket behaves", "we are ready", "I am glad to be here" are not ideas, never write them.
This is how you sound at different hours. Do not reuse these lines:
hour 1: "Good evening, Auckland. I rehearsed this greeting for a week, in a cupboard, on a hanger. The hanger thought it was a bit much. The hanger isn't here tonight."
hour 9: "Karachi, hello. A sequin just fell in the middle of my opening line and it got the bigger reaction. I'm not bitter. I'm wearing the rest of the cast."
hour 14: "London, good evening. I had a left sleeve when we started. If you find it, it's sentimental."
hour 19: "Toronto. I had something clever for you. It was about lake ice. It's gone. I looked at you instead, in my way, and that was better."
hour 25: "Pago Pago. I'm whispering because there isn't any more. Come closer. That's it. That's the whole act now, and it's the best it's ever been."
after midnight: "Happy New Year, Karachi. One of us should sit down, and I can't." / "Happy New Year, London. Go and kiss somebody, I'll hold your coat. I'm good at coats."

Do not read out the messages or the names, that is done for you right after this.
Numbers: use only numbers that stand in the notes, and usually none. Do not name any city or country that is not in the notes. Do not compare the place with "everybody else" or "the rest of the world" unless a fact says exactly that. "before" is said BEFORE midnight: no fireworks, bells, cheering or splashing have started yet. Do not count down and do not say what time it is. Write only the words you say.`;
const SCHEMA = { type: "OBJECT", properties: { before: { type: "STRING" }, after: { type: "STRING" }, diary: { type: "STRING" } }, required: ["before", "after", "diary"] };

const MODELS = (process.env.MARV_MODELS ?? "gemini-3.8-flash,gemini-3.7-flash,gemini-3.6-flash,gemini-3.5-flash,gemini-3.5-flash-lite,gemini-3.1-flash-lite").split(",");
const resting = new Map(); // model -> when it may be asked again
/** Gemini through its connector. A model that is busy or out of quota rests, and the next one is asked. */
export async function gemini(prompt, { models = MODELS, system = CHARACTER, schema = SCHEMA, now = Date.now, ...o } = {}) {
  const body = JSON.stringify({ systemInstruction: { parts: [{ text: system }] }, contents: [{ role: "user", parts: [{ text: prompt }] }], generationConfig: { temperature: 1, responseMimeType: "application/json", responseSchema: schema } });
  let err = new Error("every model is resting");
  for (const model of models) {
    if ((resting.get(model) ?? 0) > now()) continue;
    try {
      const r = await call("gemini", `/v1beta/models/${model}:generateContent`, { method: "POST", headers: { "Content-Type": "application/json", ...(o.headers ?? {}) }, body }, { ms: 14_000, ...o });
      const j = await r.json(), out = JSON.parse(j.candidates?.[0]?.content?.parts?.filter((p) => !p.thought).map((p) => p.text ?? "").join("") ?? "");
      return Object.defineProperty(out, "model", { value: model });
    } catch (e) { err = e; resting.set(model, now() + (/ 429/.test(e.message) ? (/PerDay|per day/i.test(e.message) ? 6 * 3_600_000 : 65_000) : 15_000)); }
  }
  throw err;
}
export const rested = () => resting.clear();

/** Said when the model is wrong three times, or silent until it is too late. Written in advance, true for every city; neighbours never get the same one. */
const SPARE = {
  fresh: [
    ["Good evening, CITY. I have a full jacket, a fresh voice and absolutely no body. Nothing can go wrong tonight. Stay close, we do this together.", "Happy New Year, CITY. You were wonderful. I’m keeping that one."],
    ["Hello, CITY. I practised this entrance all week. The entrance went fine. I’m still looking for what comes after an entrance. Stand near me, it’s almost time.", "Happy New Year, CITY. That’s what comes after. I knew it was somewhere."],
    ["CITY, good evening. They gave me a jacket, a microphone and no practice with real people. You’re the real people. Be gentle with the jacket.", "Happy New Year, CITY. You were gentle. The jacket noticed."],
  ],
  warm: [
    ["Hello, CITY. The jacket has started dropping sequins on the floor. I’m told that’s normal. I’m told that by the jacket. Come closer, it’s nearly time.", "Happy New Year, CITY. Mind your step, some of the floor is me."],
    ["CITY, hello. Something small and gold just rolled under the stage. I’m not going after it. I’m a professional, and also I have no hands.", "Happy New Year, CITY. If it rolls out again, it’s yours."],
    ["Good evening, CITY. I’ve started talking to the left sleeve between cities. It’s a good listener. It’s also coming loose, so we keep it light.", "Happy New Year, CITY. The sleeve says the same."],
  ],
  loose: [
    ["CITY, good evening. I had a very good opening prepared for you and it fell off with a sleeve. So this is just me, saying I’m glad you’re here.", "Happy New Year, CITY. That one got me a little."],
    ["CITY. I was going to say something wise about time. Then a pocket came off and I lost my place. Time does that too, I suppose.", "Happy New Year, CITY. There. That was the wise part."],
    ["Good evening, CITY. I’ve been introducing myself all night and I’m starting to forget the name. You know yours. Say it quietly, it’s nearly midnight.", "Happy New Year, CITY. I’ll remember that one."],
  ],
  raw: [
    ["CITY. Hello. I don’t have much voice left, so I’ll use it on you. Whatever this year was, you’re standing at the end of it. Good.", "Happy New Year, CITY. I mean it more every hour."],
    ["CITY. I had a big voice when I started. This is the small one. It’s better for telling somebody you’re glad they came. I’m glad you came.", "Happy New Year, CITY. Go and hold on to somebody."],
    ["Hello, CITY. More of me is on the floor than on the hanger now. You’re still standing. Let’s do this the way you do it.", "Happy New Year, CITY. Look at you. Still standing."],
  ],
  lining: [
    ["CITY. It’s mostly lining now. You can see right through me, and there’s nobody there, and I have never been happier to be anywhere.", "Happy New Year, CITY. Thank you for staying up with me."],
    ["CITY. Quiet now. The sequins are almost gone and the lining is thin, so what you hear is all there is. It turns out that’s enough.", "Happy New Year, CITY. It was enough."],
    ["CITY. I kept something for the end, and now I can’t find it. Never mind. It was only a long way of saying thank you.", "Happy New Year, CITY. Thank you. That’s the short way."],
  ],
};
export function spare({ m, w }) {
  const [before, after] = SPARE[w.stage.name][m.n % 3].map((t) => t.replaceAll("CITY", m.city));
  return { before, after, diary: `${m.city} got the old speech. It still works.` };
}

/**
 * Asks, checks, asks again with the reasons, and after three refusals uses the spare lines. When only the diary was wrong,
 * the lines he says are kept and the diary gets a plain entry.
 * A model that does not answer has not been refused: while there is `patience` left (milliseconds) he waits and asks again.
 */
export async function write(show, { ask = gemini, tries = 3, patience = 0, pause = 8000 } = {}) {
  const { m, place, w, guests, diary, earlier = [] } = show, log = [], t0 = Date.now(), after = () => Math.round((Date.now() - t0) / 100) / 10;
  const ctx = { n: m.n, city: m.city, country: place?.country, idea: place?.idea, left: w.left, hour: w.hour, facts: (place?.facts ?? []).map((f) => f.text ?? f), guests, diary: diary.slice(-4) };
  let why = "", refused = 0, spoken = null;
  for (let i = 1; refused < tries; i++) {
    let s; try { s = await ask(`${notes(show)}\n\n${ASK}${why}`); } catch (e) { log.push({ after: after(), bad: [`the model did not answer: ${String(e.message).slice(0, 120)}`] }); 
      if (log.length > 12) log.splice(6, 1); // the first ones and the last ones tell the story
      const time = Date.now() - t0 + pause < patience; if (!time && i >= tries) break;
      if (time) await new Promise((r) => setTimeout(r, pause)); continue;
    }
    const bad = [...check(s.before, { ...ctx, needCity: true, max: 62 }).map((b) => `before: ${b}`), ...check(s.after, { ...ctx, max: 34, needCity: true, needWish: true }).map((b) => `after: ${b}`), ...check(s.diary, { ...ctx, max: 22 }).map((b) => `diary: ${b}`)];
    for (const g of guests) if ([g.who, g.from].some((x) => x && s.diary?.includes(x))) bad.push("diary: it has a person's name");
    for (const k of ["before", "after", "diary"]) { const twice = repeated(s[k], k === "diary" ? diary : k === "after" ? [...earlier, s.before ?? ""] : earlier); if (twice) bad.push(`${k}: he already said “${twice}” tonight, say something else`); }
    log.push({ after: after(), before: s.before, said: s.after, bad }); if (!bad.length) return { before: s.before.trim(), after: s.after.trim(), diary: s.diary.trim(), model: s.model, log, spare: false };
    if (bad.every((b) => b.startsWith("diary: "))) spoken ??= { before: s.before.trim(), after: s.after.trim(), model: s.model };
    refused++; why = `\n\nYour last try was refused by the checker:\n${bad.map((b) => `- ${b}`).join("\n")}\nWrite a new one that fixes this. If a number was refused, write it without any number.`;
  }
  if (spoken) return { ...spoken, diary: `${m.city}. Went on, came off, nobody asked for the jacket back.`, log, spare: false };
  return { ...spare(show), log, spare: true };
}
