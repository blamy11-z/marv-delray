import { form } from "./ask.js";
import { stage, GUESTS } from "./stage.js";
import { stand } from "./suit.js";
import { loud, player, wave } from "./sound.js";
import { NIGHT, START, SEQUINS } from "./midnights.js";
import { catchUp, here } from "./early.js";

const $ = (q, o = document) => o.querySelector(q), nf = (n) => n.toLocaleString("en-US"), json = (u) => fetch(u).then((r) => (r.ok ? r.json() : Promise.reject(new Error(r.status))));
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids.filter((k) => k != null)); return e; };
const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
const show = stage($(".first"));
form((g) => (g.late ? void (location.href = `/m/${g.id}`) : show.deliver(g))); // after its midnight there is nothing to hold on to: he says it

// the line under the buttons tells the truth about tonight
const span = (ms) => { const m = Math.max(1, Math.round(ms / 60_000)), d = Math.floor(m / 1440), h = Math.floor(m % 1440 / 60), s = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`; return d ? `${s(d, "day")} and ${s(h, "hour")}` : h ? `${s(h, "hour")} and ${s(m % 60, "minute")}` : s(m, "minute"); };
async function status() {
  const s = await json("/api/now").catch(() => ({ now: Date.now(), mode: Date.now() < START ? "before" : "after" })), to = $("[data-status]"), next = NIGHT.find((m) => m.at > s.now);
  if (s.mode === "before") to.replaceChildren(`The first midnight is in ${span(START - s.now)}. `, el("span", { className: "keep", textContent: "No sign-up, no email." }));
  else if (next) to.replaceChildren(el("a", { href: "/app", textContent: `He’s on now. ${next.city} is in ${span(next.at - s.now)}.` }));
  else to.replaceChildren("The night is over, and he still takes messages. ", el("span", { className: "keep", textContent: "No sign-up." }));
}
status(); setInterval(() => document.hidden || status(), 60_000);
json("/api/shows").then((all) => show.truth(all)).catch(() => {});

/** Builds a block when it is close to the screen, so that the first one opens fast. */
const near = (e, f) => { const o = new IntersectionObserver(async (x) => { if (x.some((y) => y.isIntersecting)) { o.disconnect(); await f(); here(e, ...e.querySelectorAll("[data-late]")); } }, { rootMargin: "700px" }); o.observe(e); };

near($(".ages"), async () => {
  const { hours } = await json("/data/hours.json");
  for (const a of hours) {
    const jacket = el("div", { className: "jacket" }), b = el("button", { className: "play", type: "button" }), bar = el("div", { className: "line-t" });
    $(".ages").append(el("figure", { className: "age" }, jacket, el("figcaption", {}, bar, b, el("h3", {}, `Hour ${a.h}`), el("p", { textContent: `${a.city}. ${a.left ? `${nf(a.left)} sequins` : "No sequins"}` }))));
    const j = stand(jacket, { mic: false, calm: true, high: 34, spread: 380, guests: GUESTS, label: `The jacket at hour ${a.h}, ${a.left} sequins left` });
    j.set(SEQUINS - a.left, true); j.redraw();
    let was = 0;
    player(b, { src: a.sound, name: `his voice at hour ${a.h}`, note: b.parentElement.querySelector("p"), at(t, on) { bar.style.width = `${t / a.seconds * 100}%`; if (!on) return; j.wake(900); const v = loud(a.peaks, t); if (v > 0.16 && t - was > 0.12) { was = t; j.talk(0.25 + v); } if (t < was) was = 0; } });
  }
});

let dana = null;
const example = json("/data/midnight.json");
near($("#messages"), async () => {
  const { message: g } = await example, box = $(".scenes"), list = $(".story"), typed = el("span"), left = ["h", "m", "s"].map(() => el("span"));
  const canvas = el("canvas", { className: "wave" }), b = el("button", { className: "play", type: "button" }), time = el("span", { className: "mono" });
  const tag = (a, c) => el("p", { className: "tag" }, el("span", { textContent: a }), el("span", { textContent: c }));
  const line = el("p", { className: "line" }); line.innerHTML = "When midnight gets to <b>Chicago</b>, tell <b>Dana</b> this from <b>Sam</b> in <b>Tokyo</b>:";
  const link = el("p", { className: "given" }, el("span", { className: "mono", textContent: `${location.host}/m/k7d2mq9xve` }), el("b", { textContent: "Copied" }));
  const scenes = [
    ["You leave a few words", "Two first names, two cities, 120 letters.", el("div", { className: "scene" }, tag("You", "example"), line, el("p", { className: "typed" }, typed, el("i")), link, el("p", { className: "foot-note", textContent: "You get a link. Send it to Dana whenever you like." })), 6200],
    ["She opens the link early", "It counts down to her midnight, not yours.", el("div", { className: "scene" }, tag("Dana’s phone in Chicago", "example"), el("h3", { textContent: "Sam in Tokyo left something for you with Marv." }), el("div", { className: "clock" }, left[0], el("small", { textContent: "hours" }), left[1], el("small", { textContent: "min" }), left[2], el("small", { textContent: "sec" })), el("dl", { className: "two" }, ...[["Tokyo", "7:47 AM, January 1", "2027 already"], ["Chicago", "4:47 PM, December 31", "still 2026"]].map(([c, t, y]) => el("div", {}, el("dt", { textContent: c }), el("dd", { textContent: t }), el("dd", { textContent: y })))), el("p", { className: "foot-note", textContent: "The words stay hidden until midnight gets to her." })), 5600],
    ["Midnight in Chicago", "He says it out loud, and she keeps the recording.", el("div", { className: "scene" }, tag("Hour 20 of the show", "a real recording"), el("p", { className: "heard", textContent: g.text }), el("div", { className: "player" }, b, canvas, time), el("div", { className: "answer" }, el("p", {}, el("b", { textContent: "Dana answers: " }), "“I never liked that lamp.”"), el("p", { textContent: "Tokyo is in 2027 already, so Sam hears it ten seconds later." }))), 9000],
  ];
  const buttons = scenes.map(([h, p], i) => { const x = el("button", { type: "button" }, el("b", { textContent: h }), el("span", { textContent: p })); x.addEventListener("click", () => { auto = false; go(i); }); list.append(x); return x; });
  box.append(...scenes.map((s) => s[2]));
  let auto = !still, timer = 0, tick = 0, typing = 0, on = -1;
  const mmss = (t) => `0:${String(Math.max(0, Math.round(t))).padStart(2, "0")}`;
  time.textContent = mmss(g.seconds);
  let draw = () => {};
  dana = player(b, { src: g.sound, name: "Dana’s message", note: box.querySelector(".answer p:last-child"), at(t) { auto = false; draw(t); time.textContent = mmss(g.seconds - t); } });
  draw = wave(canvas, g.peaks, g.seconds, (t) => dana.seek(t));
  function go(i) {
    clearTimeout(timer); clearInterval(tick); clearInterval(typing); if (on === 2 && i !== 2) dana.stop(true); on = i;
    scenes.forEach((s, k) => { s[2].classList.toggle("on", k === i); s[2].inert = k !== i; buttons[k].setAttribute("aria-pressed", k === i); buttons[k].classList.remove("run"); buttons[k].style.setProperty("--t", `${s[3]}ms`); });
    if (i === 0) { const w = g.word; let n = still ? w.length : 0; typed.textContent = w.slice(0, n); link.classList.toggle("on", still); if (!still) typing = setInterval(() => { typed.textContent = w.slice(0, ++n); if (n >= w.length) { clearInterval(typing); link.classList.add("on"); } }, 62); }
    if (i === 1) { let s = 7 * 3600 + 12 * 60 + 44; const put = () => [Math.floor(s / 3600), Math.floor(s % 3600 / 60), s % 60].forEach((v, k) => (left[k].textContent = String(v).padStart(k ? 2 : 1, "0"))); put(); if (!still) tick = setInterval(() => { s--; put(); }, 1000); }
    if (i === 2) requestAnimationFrame(() => draw());
    if (auto) { void buttons[i].offsetWidth; buttons[i].classList.add("run"); timer = setTimeout(() => (i < 2 ? go(i + 1) : ((auto = false), buttons[2].classList.remove("run"))), scenes[i][3]); }
  }
  go(0); clearTimeout(timer); // the story starts when it is really on the screen
  new IntersectionObserver((e, o) => { if (e[0].isIntersecting) { o.disconnect(); if (on === 0 && auto) go(0); } }, { threshold: 0.55 }).observe(box);
});

/** "before: it says the number 87, which…" as a sentence for people */
const why = (b) => { const t = b.replace(/^(before|after|diary): /, ""); return `Refused, because ${t}.`; };
near($(".log"), async () => {
  const d = await example, log = $(".log"), drafts = d.log.filter((l) => l.before), before = (s) => `−${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}`;
  const row = (t, h, body, cls = "") => log.append(el("li", { className: cls }, el("time", { textContent: t }), el("b", { textContent: h }), body)), p = (...k) => el("p", {}, ...k), q = (t) => el("q", { textContent: t });
  row(before(600), `Wakes up for ${d.city}`, p(`Reads his notes: midnight ${d.n} of 38, ${Math.floor(d.hour)} hours awake, ${nf(d.left)} sequins left, ${d.facts === 1 ? "one true fact" : `${["no", "one", "two", "three"][d.facts]} true facts`} about the city${d.n % 3 ? "" : ", his diary from earlier tonight"}, and one idea to start from: `, d.idea ? q(d.idea) : "none."));
  drafts.forEach((l, i) => row(before(600 - l.after), l.bad.length ? "A draft is refused" : drafts.length > 1 ? "The next one passes" : "Writes, and it passes", p(l.wrong && l.before.includes(l.wrong) ? el("q", {}, l.before.split(l.wrong)[0], el("s", { textContent: l.wrong }), l.before.split(l.wrong).slice(1).join(l.wrong)) : q(l.before), l.bad.length ? el("span", { textContent: ` ${why(l.bad[0])}` }) : null), l.bad.length ? "no" : ""));
  row(before(600 - drafts.at(-1).after), "Writes in his diary", p(q(d.diary)));
  row(before(600 - d.ready), "Has his voice", p(`Deepgram reads it. Then code makes it ${Math.abs(d.voice.semitones).toFixed(1)} semitones lower and ${Math.round((1 - d.voice.tempo) * 100)} percent slower, because it is hour ${Math.floor(d.hour)}.`));
  row(before(75), "Closes the list", p("Everybody who left a message for this midnight gets a separate recording. What they wrote never reaches the model that writes his jokes."));
  const canvas = el("canvas", { className: "wave" }), b = el("button", { className: "play", type: "button" }), time = el("span", { className: "mono" }), note = p(), cell = el("div", {}, p(q(d.after)), el("div", { className: "player" }, b, canvas, time), note);
  row("0:00", "Midnight", cell, "air");
  const mmss = (t) => `0:${String(Math.max(0, Math.round(t))).padStart(2, "0")}`; time.textContent = mmss(d.seconds); let draw = () => {};
  const a = player(b, { src: d.sound, name: `midnight in ${d.city}`, note, at(t) { draw(t); time.textContent = mmss(d.seconds - t); } });
  draw = wave(canvas, d.peaks, d.seconds, (t) => a.seek(t));
});

near($(".bare"), () => { const j = stand($(".bare"), { mic: true, high: 30, spread: 360, guests: GUESTS.map(([x, y]) => [x, y, { who: "someone" }]), label: "The jacket at hour 26: no sequins, only the red stones" }); j.set(SEQUINS, true); j.redraw(); });
catchUp();
