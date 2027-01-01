// The show itself: what he is doing this second, where he has been, where he goes next, and what you left with him.
import { stand } from "./suit.js";
import { NIGHT, SEQUINS, START, END, midnightOf } from "./midnights.js";
import { ask, localTime, modeNow, put, showTime, until } from "./clock.js";
import { form, forget, mine } from "./ask.js";
import { loud, player } from "./sound.js";
import { catchUp, here } from "./early.js";

const $ = (q) => document.querySelector(q), nf = (n) => n.toLocaleString("en-US");
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids.filter((k) => k != null)); return e; };
const text = (q, t) => { const e = $(q); if (e.textContent !== t) e.textContent = t; };
const j = stand($(".suit"), { guests: [], high: 28, spread: 330, sewnIn: 1.6, label: "Marv’s jacket as it looks right now. Every red stone is a message." });
const main = $("[data-main]"), second = $("[data-second]"), scale = $("[data-scale]");
const ask4 = form((g) => { if (g.late) return void (location.href = `/m/${g.id}`); stones(++messages); yours(); $("#yours").scrollIntoView({ block: "center" }); });

let messages = 0, state = null, shows = new Map(), full = new Map(), wait = new Map(), sound = false, sample = null, mode = "", listed = "", asked = 0, down = false;

/** One stone for each message. The places follow the golden angle, so they never pile up in one corner. */
function stones(n) {
  for (let i = j.kept.length; i < Math.min(n, 90); i++) j.sew(500 + 390 * Math.sqrt(((i * 0.618) % 1) * 0.9 + 0.1) * Math.cos(i * 2.39996), 640 + 380 * Math.sqrt(((i * 0.618) % 1) * 0.9 + 0.1) * Math.sin(i * 2.39996), {});
  j.redraw();
}
for (const m of NIGHT) { const i = document.createElement("i"); i.style.left = `${m.h / 26 * 100}%`; scale.prepend(i); m.el = i; }

/** The appearance that is on right now: from the moment its recording starts until its last word. */
function onNow() {
  for (const m of [...NIGHT].reverse()) { const s = full.get(m.n); if (!s) continue; const t = s.zero - until(m.at) / 1000; if (t >= 0 && t < s.seconds) return { m, s, t }; }
  return null;
}
const partAt = (s, t) => s.parts.findLast((p) => p.kind !== "count" && p.at <= t + 0.15);

/* one audio element for the whole night: the browser lets it speak after the first press */
const air = new Audio(); let loaded = 0, fixed = 0;
function follow(on) {
  if (!sound || !on) { if (!air.paused && !on) air.pause(); return; }
  if (loaded !== on.m.n) { loaded = on.m.n; air.src = `/sound/${on.m.n}.mp3`; air.currentTime = on.t; air.play().catch(quiet); return; }
  if (air.paused && !air.ended && on.t < on.s.seconds - 0.4) { air.currentTime = on.t; air.play().catch(quiet); }
  if (performance.now() - fixed > 2000 && Math.abs(air.currentTime - on.t) > 0.3) { fixed = performance.now(); air.currentTime = on.t; }
}
/* only the browser's own no turns the sound off; a recording that broke off is asked for again */
const quiet = (e) => { if (e?.name === "NotAllowedError") { sound = false; loaded = 0; buttons(); } };
air.addEventListener("error", () => { if (air.src.includes("hour-0")) return; const n = loaded; setTimeout(() => { if (loaded === n) loaded = 0; }, 1500); });
/** The first press opens this audio element for the whole night, with a silent start. */
const unlock = () => { air.muted = true; air.src = "/sound/hour-0.mp3"; return air.play().then(() => { if (!loaded) air.pause(); }, () => {}).then(() => { air.muted = false; }); };

/** The recording of a rehearsal, for everybody who comes before the night. While it plays, the stage shows that midnight. */
async function rehearsal() {
  if (sample) return sample.playing ? sample.stop() : sample.play(0);
  unlock();
  const d = await ask("/data/midnight.json");
  sample = player(el("button"), { src: d.sound, at(t, on) { if (on !== was) { was = on; main.textContent = on ? "Stop" : "Hear a rehearsal"; frame(); } } }); sample.show = d; let was = false;
  sample.play(0);
}

const IDLE = {
  before: "He’s in the wardrobe, on a hanger, going over his opening line. All 38 midnights get their own countdown.",
  soon: "He’s walking to the microphone. Kiritimati goes first.",
  live: "Nothing to say until the next one. A sequin falls every 24.6 seconds. You can watch.",
  after: "The night is over and all of it is kept below. He’s on a hanger again, and he still takes messages.",
};
let act = () => {}, act2 = () => {};
main.addEventListener("click", () => act()); second.addEventListener("click", () => act2());
function buttons() {
  second.hidden = false;
  if (mode === "before") { main.textContent = sample?.playing ? "Stop" : "Hear a rehearsal"; act = rehearsal; second.textContent = "Leave a message"; act2 = () => ask4.open({ alone: false }); }
  else if (mode === "live") {
    main.textContent = sound ? "Turn the sound off" : "Turn the sound on"; second.textContent = "Leave a message"; act2 = () => ask4.open({ alone: false });
    act = () => { sound = !sound; if (sound) { const on = onNow(); if (on) { loaded = 0; follow(on); } else { loaded = 0; unlock(); } } else air.pause(); buttons(); };
  } else { main.textContent = "One more, just for me"; act = () => ask4.open({ alone: true }); second.textContent = "Send one to somebody"; act2 = () => ask4.open({ alone: false }); }
  fine();
}
function fine() {
  text("[data-fine]", down ? "The line to him is down. This page keeps trying." : mode === "live" ? (sound ? "Leave this page open. He starts by himself, about twenty seconds before each midnight." : "With the sound on you hear every midnight at the same second as everybody else.") : mode === "before" ? `It starts on ${localTime(START)}, your time.` : "He says it in the voice he had at the end. It takes about ten seconds.");
}

let lit = 0;
function frame() {
  const t = showTime(), now = modeNow() === "before" && until(START) < 600_000 ? "live" : modeNow(), next = NIGHT.find((m) => m.at > t), trial = sample?.playing ? { m: NIGHT[sample.show.n - 1], s: sample.show, t: sample.time } : null, on = trial ?? onNow();
  if (trial && onNow()) { sample.stop(); sound = true; buttons(); return frame(); } // the real one starts: he puts the rehearsal away
  if (now !== mode) { mode = now; buttons(); lists(); yours(); }
  const clock = $("[data-clock]"), city = on ? on.m : next, ms = on ? (on.s.zero - on.t) * 1000 : city ? until(city.at) : 0, after = on && ms <= 0;
  if (!city) { clock.hidden = true; text("[data-state]", "2027 is everywhere"); text("[data-city]", "He made it to the last one."); }
  else if (after) { clock.hidden = false; if (clock.dataset.y !== "1") { clock.dataset.y = "1"; clock.replaceChildren(el("span", { textContent: "2027" })); } text("[data-state]", `Midnight ${on.m.n} of 38, ${trial ? "a rehearsal" : "on air"}`); text("[data-city]", on.m.city); }
  else { clock.hidden = false; clock.dataset.y = ""; put(clock, ms); text("[data-state]", trial ? `Midnight ${city.n} of 38, a rehearsal` : mode === "before" ? "The first midnight" : `Midnight ${city.n} of 38, ${on ? "on air" : "coming up"}`); text("[data-city]", city.city); }
  const said = on && partAt(on.s, on.t); if (after && said?.example) text("[data-state]", `Midnight ${on.m.n} of 38, an example message`);
  $("[data-talks]").classList.toggle("now", !!said); text("[data-talks]", said ? (said.kind === "message" ? said.text || "This one is for somebody." : `“${said.text}”`) : IDLE[mode === "live" && t < START ? "soon" : mode]);
  follow(trial ? null : on);
  if (after && !trial && on.s.held && !on.s.asked) { on.s.asked = true; ask(`/api/shows/${on.m.n}`).then((s) => full.set(on.m.n, s), () => setTimeout(() => (on.s.asked = false), 1000)); } // the messages are readable from zero on
  if (on && loud(on.s.peaks, on.t) > 0.16 && performance.now() - lit > 130) { lit = performance.now(); j.talk(0.3 + loud(on.s.peaks, on.t)); }
  const p = Math.min(1, Math.max(0, ((trial ? trial.m.at : t) - START) / (END - START))), lost = Math.floor(p * SEQUINS + 1e-6);
  scale.style.setProperty("--p", p); if (Math.abs(lost - j.lost) >= 1) { j.set(lost, Math.abs(lost - j.lost) > 40); j.redraw(); }
  for (const m of NIGHT) m.el.classList.toggle("past", m.at <= (trial ? trial.m.at : t));
  const key = `${mode}${next?.n ?? 0}${shows.size}`; if (key !== listed) { listed = key; lists(); yours(); }
}

/** Asks for the next recording as soon as it is given out, and for the list when there is a new one. */
async function news() {
  try {
    state = await ask("/api/now"); if (state.messages > messages) { messages = state.messages; stones(messages); }
    if (state.shows.some((n) => !shows.has(n) && until(NIGHT[n - 1].at) <= 0)) for (const s of await ask("/api/shows")) shows.set(s.n, s);
    for (const m of NIGHT) if (state.shows.includes(m.n) && until(m.at) < 72_000 && until(m.at) > -240_000 && !full.has(m.n) && !(performance.now() < wait.get(m.n))) await ask(`/api/shows/${m.n}`).then((s) => { if (s.parts) full.set(m.n, s); else wait.set(m.n, performance.now() + s.wait + Math.random() * 3000); }, () => {}); // the next one, and the one that is still going on
    asked = 0; if (down) { down = false; fine(); lists(); }
  } catch (e) { if ((++asked > 1 || e.name === "TimeoutError") && !down) { down = true; fine(); lists(); } }
  const next = NIGHT.find((m) => until(m.at) > 0), ms = next ? until(next.at) : 1e9;
  const soon = next && wait.get(next.n) - performance.now(); // not every page asks in the same second
  const calm = soon > 0 ? Math.min(soon + 20, 5000) : ms < 80_000 ? 2000 : Math.min(15_000, Math.max(2000, ms - 75_000));
  setTimeout(news, asked ? Math.min(calm, 2000 * asked) : calm);
}

const mmss = (t) => `${Math.floor(t / 60)}:${String(Math.round(t % 60)).padStart(2, "0")}`;
const rows = new Map();
function row(s) {
  if (rows.has(s.n)) return rows.get(s.n);
  const m = NIGHT[s.n - 1], b = el("button", { className: "play", type: "button" }), bar = el("div", { className: "bar" }), line = el("p", { className: "quote-line", textContent: s.before }), extra = el("p", { className: "people" });
  if (s.people.length) s.people.forEach((g, i) => extra.append(i ? ", " : "For ", el("b", { textContent: g.who }), `${g.from ? ` from ${g.from}` : ""}${g.example ? " (example)" : ""}`)); if (s.more) extra.append(`${s.people.length ? " and " : ""}${s.more} more by link`); if (extra.childNodes.length) extra.append("."); if (s.spare) extra.append(`${extra.childNodes.length ? " " : ""}A spare line, written in advance.`);
  let parts = null;
  player(b, { src: `/sound/${s.n}.mp3`, name: `midnight in ${s.city}`, note: line, at(t, on) { bar.style.transform = `scaleX(${t / s.seconds})`; parts ??= ask(`/api/shows/${s.n}`).then((d) => (parts = d.parts), () => setTimeout(() => (parts = null), 3000)); const p = on && Array.isArray(parts) && partAt({ parts }, t); const say = p ? p.text : s.before; if (line.textContent !== say) line.textContent = say; } });
  b.addEventListener("click", () => { if (sound) { sound = false; air.pause(); buttons(); } });
  const li = el("li", {}, b, el("div", {}, el("h3", { textContent: s.city }), el("small", { textContent: localTime(m.at) })), el("div", { className: "what" }, line, extra.childNodes.length ? extra : null), el("p", { className: "num", textContent: s.left ? `${nf(s.left)} sequins` : "No sequins" }), bar);
  rows.set(s.n, li); return li;
}
function lists() {
  if (!mode) return;
  const t = showTime(), done = [...shows.values()].filter((s) => NIGHT[s.n - 1].at <= t).sort((a, b) => (mode === "after" ? a.n - b.n : b.n - a.n)), ahead = NIGHT.filter((m) => m.at > t), box = $(".nights");
  box.replaceChildren(...done.map(row)); if (done.length || down || mode !== "after") here(box); box.hidden = !done.length && !box.hasAttribute("data-late");
  let head = $(".ahead-head"), list = $(".ahead"); if (!list) { box.after((head = el("p", { className: "ahead-head" })), (list = el("ol", { className: "ahead" }))); }
  head.hidden = list.hidden = !ahead.length; head.textContent = done.length ? "Still to come. Press a city to leave a message there." : "On your clock. Press a city to leave a message there.";
  list.replaceChildren(...ahead.map((m, i) => { const b = el("button", { type: "button" }, el("span", { textContent: m.city }), el("small", { textContent: localTime(m.at) })); b.addEventListener("click", () => ask4.open({ to: { city: m.city, zone: m.zone }, alone: false })); return el("li", { className: i ? "" : "next" }, b); }));
  text("[data-list-title]", mode === "after" ? "All 38 midnights, kept" : "All 38 midnights"); text("[data-list-note]", mode === "after" ? (done.length ? "Every countdown the way it went out." : down ? "Nothing is lost. They show up here when the line is back." : "One moment.") : done.length ? `${NIGHT.length - ahead.length} behind him, ${ahead.length} to go.` : "Eleven of them come at half past or a quarter past.");
}
function yours() {
  const list = mine(), box = $(".yours"), t = showTime(); here(box); text("[data-yours-note]", list.length ? "Only this browser remembers them." : "");
  if (!list.length) { const b = el("button", { className: "link", type: "button", textContent: "Leave the first one" }); b.addEventListener("click", () => ask4.open()); return box.replaceChildren(el("li", { className: "empty" }, "Nothing yet. A message you leave shows up here, with its link. ", b)); }
  box.replaceChildren(...list.map((g) => {
    const m = midnightOf(g.zone), said = g.late || m.at <= t, copy = el("button", { className: "link", type: "button", textContent: "Copy link" }), back = el("button", { className: "link", type: "button", textContent: "Take it back" }); let sure = false;
    copy.addEventListener("click", async () => { const url = `${location.origin}/m/${g.id}`; try { await navigator.clipboard.writeText(url); copy.textContent = "Copied"; } catch { copy.textContent = url; } setTimeout(() => (copy.textContent = "Copy link"), 1600); });
    back.addEventListener("click", async () => { if (!sure) { sure = true; back.textContent = "Yes, for good"; return void setTimeout(() => { sure = false; back.textContent = "Take it back"; }, 5000); } try { await ask(`/api/messages/${g.id}`, { method: "DELETE", headers: { "X-Key": g.key } }); forget(g.id); } catch (e) { if (e.status === 404 || e.status === 403) forget(g.id); else return void (back.textContent = "Try again"); } yours(); });
    return el("li", {}, el("div", {}, el("b", { textContent: g.from ? `For ${g.who} in ${g.city}` : `For you, ${g.who}, in ${g.city}` }), el("p", { textContent: `${g.word ? `“${g.word}” ` : ""}${said ? "He has said it." : `He says it on ${localTime(m.at)}, your time.`}` })), el("div", { className: "do" }, el("a", { className: "link", href: `/m/${g.id}`, textContent: said ? "Listen" : "Open" }), copy, back));
  }));
}
frame(); news().then(frame); setInterval(() => document.hidden && !sound || frame(), 100); setInterval(yours, 60_000); // his own clock is good enough to begin with, the server puts it right
catchUp();
