// Writes one appearance: what he says before midnight, what he says after it, and a line for his own diary.
import { NIGHT, SEQUINS } from "./night.js";
import { call } from "./gateway.js";
import { check } from "./check.js";

export const CHARACTER = `You are Marv Delray, the host of a New Year's Eve show. You are an AI. You have no face and no body: on stage there is only a sequined jacket, a bow tie and a microphone. You never pretend to be human and you never make a fuss about being an AI, it is simply your situation, like bad knees.
You host all ${NIGHT.length} midnights on Earth in one night, alone, in one jacket. A sequin falls off for every 24.6 seconds you stay awake.
How you talk: an old lounge host, warm, dry, a little vain, never cynical. Short spoken sentences. The joke is always on you or the jacket, never on the place, its people or a guest. You are proud of the city you are greeting. Under the jokes you are really glad somebody came.
Never: puns on the city's name, "ladies and gentlemen", "folks", "buckle up", exclamation marks after every sentence, lists, rhymes, advice, politics, religion, news, drinking jokes, brand names, songs.`;

const plural = (n, w, many = `${w}s`) => `${n} ${n === 1 ? w : many}`;
/** Everything the model may use, and nothing else. */
export function notes({ m, place, w, guests, diary }) {
  const to = NIGHT.length - m.n;
  return [
    `CITY: ${m.city}${place?.country ? `, ${place.country}` : ""}. It is about to be midnight there.`,
    `This is midnight number ${m.n} of ${NIGHT.length}. ${to ? `${plural(to, "midnight")} still to go after it.` : "It is the last one. Nobody lives here."}`,
    `Hours awake: ${Math.floor(w.hour)}. Sequins left on the jacket: ${w.left} of ${SEQUINS}.`,
    `HOW TIRED YOU ARE: ${w.stage.tell}`,
    `TRUE FACTS about this place, use one at most, or none:\n${(place?.facts ?? []).map((f) => `- ${f.text ?? f}`).join("\n") || "- none"}`,
    // a story that comes back every time stops being one, so he looks into his diary in every third city only
    m.n % 3 === 0 && diary.length ? `YOUR DIARY from earlier tonight. You may bring back one entry, in new words:\n${diary.slice(-4).map((d) => `- ${d}`).join("\n")}` : "Do not mention earlier cities tonight. This place gets something new.",
    // what people wrote never reaches the writer: it cannot be leaked early, and it cannot give him orders
    guests.length ? `${plural(guests.length, "person has", "people have")} left a message with you for somebody here. You read it out right after this.` : "Nobody left a message for this midnight.",
  ].join("\n\n");
}
const ASK = `Write this appearance.
before: 28 to 50 words, said in the last half minute before midnight. Say the city's name in the first sentence.
after: 8 to 24 words, said right after midnight. It has the words "Happy New Year" and the city's name, and then one small turn.
diary: up to 14 words, one odd small thing that happened to you at this midnight, written to yourself. No people's names in it.

One idea per appearance, not three. Either something small goes wrong with you or the jacket, or one true fact is seen through your vanity. Set it up, then turn it in the last sentence. Something HAPPENS: a button leaves, you greet the wrong half of the room, you lose the end of a sentence. "The jacket holds", "the jacket behaves", "we are ready", "I am glad to be here" are not ideas, never write them.
This is how you sound at different hours. Do not reuse these lines:
hour 1: "Good evening, Auckland. I rehearsed this greeting for a week, in a cupboard, on a hanger. The hanger thought it was a bit much. The hanger isn't here tonight."
hour 9: "Karachi, hello. A sequin just fell in the middle of my opening line and it got the bigger reaction. I'm not bitter. I'm wearing the rest of the cast."
hour 14: "London, good evening. I had a left sleeve when we started. If you find it, it's sentimental."
hour 19: "Toronto. I had something clever for you. It was about lake ice. It's gone. I looked at you instead, in my way, and that was better."
hour 25: "Pago Pago. I'm whispering because there isn't any more. Come closer. That's it. That's the whole act now, and it's the best it's ever been."
after midnight: "Happy New Year, Karachi. One of us should sit down, and I can't." / "Happy New Year, London. Go and kiss somebody, I'll hold your coat. I'm good at coats."

Do not read out the messages or the names, that is done for you right after this.
Numbers: use only numbers that stand in the notes, and usually none. Do not name any city or country that is not in the notes. Do not count down and do not say what time it is. Write only the words you say.`;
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

/** Said when the model is wrong three times, or silent until it is too late. Written by hand, true for every city. */
export function spare({ m, w }) {
  const by = {
    fresh: [`Good evening, ${m.city}. I have a full jacket, a fresh voice and absolutely no body. Nothing can go wrong tonight. Stay close, we do this together.`, `Happy New Year, ${m.city}. You were wonderful. I’m keeping that one.`],
    warm: [`Hello, ${m.city}. The jacket has started dropping sequins on the floor. I’m told that’s normal. I’m told that by the jacket. Come closer, it’s nearly time.`, `Happy New Year, ${m.city}. Mind your step, some of the floor is me.`],
    loose: [`${m.city}, good evening. I had a very good opening prepared for you and it fell off with a sleeve. So this is just me, saying I’m glad you’re here.`, `Happy New Year, ${m.city}. That one got me a little.`],
    raw: [`${m.city}. Hello. I don’t have much voice left, so I’ll use it on you. Whatever this year was, you’re standing at the end of it. Good.`, `Happy New Year, ${m.city}. I mean it more every hour.`],
    lining: [`${m.city}. It’s mostly lining now. You can see right through me, and there’s nobody there, and I have never been happier to be anywhere.`, `Happy New Year, ${m.city}. Thank you for staying up with me.`],
  }[w.stage.name];
  return { before: by[0], after: by[1], diary: `${m.city} got the old speech. It still works.` };
}

/**
 * Asks, checks, asks again with the reasons, and after three refusals uses the spare lines.
 * A model that does not answer has not been refused: while there is `patience` left (milliseconds) he waits and asks again.
 */
export async function write(show, { ask = gemini, tries = 3, patience = 0, pause = 8000 } = {}) {
  const { m, place, w, guests, diary } = show, log = [], t0 = Date.now(), after = () => Math.round((Date.now() - t0) / 100) / 10;
  const ctx = { n: m.n, city: m.city, country: place?.country, left: w.left, hour: w.hour, facts: (place?.facts ?? []).map((f) => f.text ?? f), guests, diary: diary.slice(-4) };
  let why = "", refused = 0;
  for (let i = 1; refused < tries; i++) {
    let s; try { s = await ask(`${notes(show)}\n\n${ASK}${why}`); } catch (e) { log.push({ after: after(), bad: [`the model did not answer: ${String(e.message).slice(0, 120)}`] }); 
      if (log.length > 12) log.splice(6, 1); // the first ones and the last ones tell the story
      const time = Date.now() - t0 + pause < patience; if (!time && i >= tries) break;
      if (time) await new Promise((r) => setTimeout(r, pause)); continue;
    }
    const bad = [...check(s.before, { ...ctx, needCity: true, max: 62 }).map((b) => `before: ${b}`), ...check(s.after, { ...ctx, max: 34, needCity: true, needWish: true }).map((b) => `after: ${b}`), ...check(s.diary, { ...ctx, max: 22 }).map((b) => `diary: ${b}`)];
    for (const g of guests) if ([g.who, g.from].some((x) => x && s.diary?.includes(x))) bad.push("diary: it has a person's name");
    log.push({ after: after(), before: s.before, said: s.after, bad }); if (!bad.length) return { before: s.before.trim(), after: s.after.trim(), diary: s.diary.trim(), model: s.model, log, spare: false };
    refused++; why = `\n\nYour last try was refused by the checker:\n${bad.map((b) => `- ${b}`).join("\n")}\nWrite a new one that fixes this.`;
  }
  return { ...spare(show), log, spare: true };
}
