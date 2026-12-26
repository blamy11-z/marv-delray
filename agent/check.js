// The model writes the jokes. This file decides whether they may go on air.
import { readFileSync } from "node:fs";
import { NIGHT, SEQUINS, HOURS, midnightOf } from "./night.js";
import { numbers } from "./numbers.js";
import { spoken, unheart } from "../web/js/words.js";

const RUDE = /\b(fuck\w*|shit\w*|bitch\w*|cunt\w*|dick(?:s|head)?|cock|pussy|asshole|bastard|whore|slut|nigg\w*|fag\w*|retard\w*|rape\w*|(?:neo-?)?nazi(?:s|sm|sts?)?|hitler|suicide|kill\s+(?:your|my|him|her|them)\w*)\b/i;
// people write to him from everywhere, so the best known ones from elsewhere too, the way they look in English letters
const RUDE_ABROAD = /\b(put[ao]s?|hij[oa]s? de puta|mierda|pendej[oa]s?|cabron(?:es)?|maric[ao]n(?:es)?|putain|salope|connard|encule|merde|scheisse|scheiße|hurensohn|arschloch|fotze|cazzo|stronz[oai]|vaffanculo|caralho|porra|suka|bl(?:y|i|j)a(?:t|d)\w*|p[ie]d[oae]r\w*|pidvoras\w*|pi[zs]d(?:a|e|u|y)\w*|(?:na)?khuy\w*|nahuy|dolbo[ey]\w*|mudak\w*|gandon\w*|zalup\w*|shlyu(?:h|kh)\w*|kurwa\w*)\b|\bf[*#]+c?k|\bsh[*#]+t|\bb[*#]+tch|\bc[*#]+nt/i;
const LEET = { 0: "o", 1: "i", 3: "e", 4: "a", 5: "s", $: "s", "!": "i" };
/** The same word with accents taken off, and once more with the digits people hide letters behind. */
const rude = (t) => { const x = t.normalize("NFD").replace(/\p{M}/gu, ""), y = x.replace(/(?<=\p{L})[01345$!](?=\p{L})/gu, (c) => LEET[c]); return [t, x, y].some((v) => RUDE.test(v) || RUDE_ABROAD.test(v)); };
const HUMAN = /\b(i am|i'm|i’m|as) (?:just |only )?(?:a |an )?(?:(?:real|actual|living|live|mere|warm|breathing|flesh[- ]and[- ]blood|only) ){0,3}(?:human|person|man|guy)\b|\bnot an? (?:ai|robot|machine)\b|\bmy (?:pulse|heartbeat|blood|doctor|wife|husband|mother|father|childhood)\b/i;
const BODY = /\bmy (?:own |left |right |two |only )?(?:teeth|tooth|thumbs?|fingers?|fists?|hands?|arms?|wrists?|elbows?|throat|tongue|lips?|mouth|nose|ears?|eyes?|eyelids|face|cheeks?|chin|head|hair|skin|bones|spine|ribs|knees?|legs?|ankles?|toes?|foot|feet|stomach|belly|heart|brain|lungs|breath)\b|\ba tooth\b|\b(?:a|the|this) (?:dry |sore |tired |hoarse )?throat\b/i;
const STAGE = /[[\]{}<>*_#]|https?:|www\./i;
const EMOJI = /\p{Extended_Pictographic}/u;
const wordsOf = (s) => s.split(/\s+/).filter(Boolean).length;
// Countries, American states and the thousand biggest cities. A few of them are ordinary words at the start of a sentence, those are left out.
const WORDS = new Set(["Queens", "Perm", "Natal", "Orange", "Mobile", "Nice", "Reading", "Split", "Bath", "Hull", "Cork", "Buffalo"]);
const ALSO = ["Moscow", "Berlin", "Madrid", "Rome", "Lisbon", "Toronto", "Vancouver", "Seattle", "Boston", "Miami", "Atlanta", "Dallas", "Houston", "Phoenix", "Las Vegas", "Vegas", "Hawaii", "Alaska", "Japan", "China", "Beijing", "Shanghai", "Hong Kong", "Singapore", "Korea", "Seoul", "India", "Delhi", "Pakistan", "Nepal", "Bangladesh", "Thailand", "Myanmar", "Philippines", "Australia", "New Zealand", "Fiji", "Kiribati", "Samoa", "Afghanistan", "Iran", "Egypt", "Kenya", "France", "England", "Britain", "Ireland", "Scotland", "Portugal", "Spain", "Germany", "Italy", "Greenland", "Brazil", "Canada", "Mexico", "Africa", "Europe", "Asia", "America", "Newfoundland", "Nova Scotia", "Tahiti", "Polynesia", "Turkey", "Burma", "Congo", "Ivory Coast", "Palestine"];
const atlas = JSON.parse(readFileSync(new URL("../web/data/cities.json", import.meta.url), "utf8")).cities, country = new Intl.DisplayNames(["en"], { type: "region" });
const PLACES = [...new Set([...NIGHT.map((m) => m.city), ...ALSO, ...atlas.map((c) => country.of(c[2]).replace(/ \(.*| SAR China$/, "")), ...atlas.filter((c) => c[2] === "US").map((c) => c[1]), ...atlas.slice(0, 1000).map((c) => c[0]).filter((c) => c.length > 3)])].filter((p) => p && !WORDS.has(p)).sort((a, b) => b.length - a.length);
const PLACE = new RegExp(`(?<![\\p{L}\\p{M}])(?:${PLACES.map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})(?![\\p{L}\\p{M}])`, "gu");

/**
 * @param text what he wants to say
 * @param ctx  { n, city, country, left, hour, facts:[text], guests:[{who,from,word}], diary:[text], max, needCity }
 * @returns a list of reasons why not. Empty means it may go on air.
 */
/** He may count what hangs on him up to four, "two sleeves" or "my third button": that is his own jacket and not a claim about the world. */
const OWN = /(?<!-|ty\s|hundred\s|hundred and\s)\b(?:two|three|four|second|third|fourth)\s+(?:(?:more|other|loose|small|gold|tired|good|last|top|of my|of the)\s+){0,2}(?:sequins?|buttons?|threads?|stitch(?:es)?|sleeves?|cuffs?|lapels?|shoulders?|pockets?|seams?)\b|\btwo of us\b/gi;
export function check(text, ctx) {
  const bad = [], t = (text ?? "").trim(); if (!t) return ["it is empty"];
  const max = ctx.max ?? 60; if (wordsOf(t) > max) bad.push(`it is ${wordsOf(t)} words long, the limit is ${max}`);
  if (rude(t)) bad.push("it has a rude word"); if (HUMAN.test(t)) bad.push("it says or hints that he is human, he is an AI and never hides it");
  if (BODY.test(t)) bad.push(`it says “${BODY.exec(t)[0].toLowerCase()}”, and he has no body, only the jacket`);
  const run = copied(t, ctx.idea); if (run) bad.push(`it copies “${run}” from the idea instead of saying it his own way`);
  if (STAGE.test(t)) bad.push("it has stage directions, markup or a link, write only the words he says"); if (EMOJI.test(t)) bad.push("it has an emoji");
  if (/\d{1,2}:\d{2}/.test(t)) bad.push("it says a clock time, the screen shows the time, he does not");
  if (ctx.needCity && !t.includes(ctx.city)) bad.push(`it never says ${ctx.city}`);
  if (ctx.needWish && !/happy new year/i.test(t)) bad.push("it never says Happy New Year");
  if (/\bjacket (?:is )?(?:still )?(?:hold|behav|stay|remain)/i.test(t)) bad.push("nothing happens in it, the jacket only holds or behaves");
  const known = [ctx.city, ctx.country ?? "", ctx.idea ?? "", ...(ctx.facts ?? []), ...(ctx.diary ?? [])].join(" ");
  for (const [p] of t.replaceAll("’", "'").matchAll(PLACE)) if (!known.replaceAll("’", "'").includes(p)) bad.push(`it names ${p}, which is not in the notes`);
  const ok = new Set([ctx.n, ctx.n - 1, NIGHT.length - ctx.n, NIGHT.length - ctx.n + 1, NIGHT.length, HOURS, Math.floor(ctx.hour), Math.round(ctx.hour), Math.ceil(ctx.hour), Math.round(HOURS - ctx.hour), ctx.left, SEQUINS, SEQUINS - ctx.left, 2026, 2027, (ctx.guests ?? []).length, ...[ctx.idea ?? "", ...(ctx.facts ?? []), ...(ctx.diary ?? []), ...(ctx.guests ?? []).map((g) => g.word ?? "")].flatMap(numbers)]);
  const near = (v) => [ctx.left, SEQUINS - ctx.left].some((x) => v >= 100 && v % 100 === 0 && Math.abs(x - v) < 100); // "about a thousand sequins"
  const facts = (ctx.facts ?? []).join(" "); if (/\bhalf\b|\bthirty\b|\b30\b/i.test(facts)) ok.add(30); if (/\b(?:three[- ])?quarters?\b|\b45\b/i.test(facts)) { ok.add(45); ok.add(15); } // clocks that stand half an hour apart may be called thirty minutes
  for (const v of numbers(t.replace(OWN, " "))) if (!ok.has(v) && !near(v)) bad.push(`it says the number ${v}, which is not in the notes`);
  return [...new Set(bad)];
}

const sentences = (t) => String(t ?? "").split(/(?<=[.!?])\s+/).map((s) => [s.trim(), s.toLowerCase().replace(/[^\p{L}\p{N} ]/gu, "").trim()]).filter(([, k]) => k.split(/\s+/).length > 3 && !k.startsWith("happy new year"));
const flat = (t) => String(t ?? "").toLowerCase().replace(/[’']/g, "'").split(/[^\p{L}\p{N}']+/u).filter(Boolean);
/** Seven words in a row that stand in the idea too: then he is reading our note aloud instead of thinking of something. */
export function copied(text, idea) { const w = flat(text), all = ` ${flat(idea).join(" ")} `; for (let i = 0; i + 7 <= w.length; i++) if (all.includes(` ${w.slice(i, i + 7).join(" ")} `)) return w.slice(i, i + 7).join(" "); return null; }
/** Things on him that he likes to talk about too much. What came up in two of his last four appearances rests for a while. */
const PROPS = ["button", "lapel", "sleeve", "cuff", "lining", "pocket", "shoulder", "moth", "thread", "hem", "seam", "hanger", "bow tie", "microphone", "stage", "piano", "orchestra"];
export function worn(appearances) { const last = appearances.slice(-4).map((t) => t.toLowerCase()); return PROPS.filter((p) => last.filter((t) => new RegExp(`\\b${p}s?\\b`).test(t)).length > 1); }
/** A sentence he has already used tonight, word for word, or nothing. A joke that comes twice sounds like a machine. */
export function repeated(text, earlier) { const used = new Set(earlier.flatMap(sentences).map(([, k]) => k)); return sentences(text).find(([, k]) => used.has(k))?.[0] ?? null; }

const tidy = (v) => String(v ?? "").normalize("NFC").replace(/[\p{Cc}\p{Cf}]/gu, " ").replace(/\s+/g, " ").trim();
/** His voice is English. Of Greek or Japanese it makes a noise, and a wrong name at midnight is worse than none. */
const FOREIGN = /[^\p{Script=Latin}\p{Script=Common}\p{Script=Inherited}]/u;
const NAME = /^[\p{L}\p{M}][\p{L}\p{M}'’. -]*$/u;
/** A typed heart and a pair of years look like markup and like a phone number, and are neither. */
const harmless = (t) => unheart(t).replace(/\b(?:19|20)\d\d ?[-–] ?(?:19|20)\d\d\b/g, " ");
const CONTACT = /https?:|www\.|@|\.(com|net|org|io|xyz|gg|me)\b|\d[\d ().-]{5,}\d|[<>{}[\]\\]/i;

/**
 * People write the names and the words themselves. All of it is read aloud, so all of it passes here first.
 * An empty `from` means the message is for the person who wrote it.
 */
export function checkMessage(input) {
  const g = Object.fromEntries(["who", "city", "zone", "from", "fromCity", "fromZone", "word"].map((k) => [k, tidy(input?.[k])]));
  if (!g.who) return { error: "He needs a name to say." };
  if (FOREIGN.test(Object.values(g).join(" "))) return { error: "He can’t read that alphabet. Spell it the way it sounds, in English letters." };
  for (const n of [g.who, g.from]) if (n && (n.length > 24 || !NAME.test(n))) return { error: "Only letters in a name, up to 24 of them." };
  for (const c of g.from ? [g.city, g.fromCity] : [g.city]) if (!c || c.length > 60 || CONTACT.test(c) || !/^['’‘]?[\p{L}\p{M}\d]/u.test(c)) return { error: "That city has signs he can’t read." };
  if (!midnightOf(g.zone) || (g.from && !midnightOf(g.fromZone))) return { error: "He doesn’t know when midnight gets to that city." };
  if ([...g.word].length > 120) return { error: "Keep it to 120 letters. He has 38 of these to do." };
  const all = `${g.who} ${g.from} ${g.word}`; if (CONTACT.test(harmless(all)) || CONTACT.test(harmless(spoken(all)))) return { error: "No links, emails or phone numbers, please." };
  const name = (n) => (["Dick", "Khūy"].includes(n) ? "" : n); // somebody’s grandfather, and a town in Iran
  if (rude(`${name(g.who)} ${name(g.from)} ${name(g.city)} ${name(g.fromCity)} ${g.word} ${spoken(g.word)}`)) return { error: "He won’t read that one out." };
  if (!g.from) Object.assign(g, { fromCity: "", fromZone: "", word: "" });
  return { message: { ...g, quiet: !!input?.quiet && !!g.from } };
}
