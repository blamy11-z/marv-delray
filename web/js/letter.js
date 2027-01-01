// The page behind the link: it counts down to one person's midnight, and then it plays.
import { full } from "./words.js";
import { stand } from "./suit.js";
import { GUESTS } from "./stage.js";
import { SEQUINS, START, END } from "./midnights.js";
import { ask, localTime, put, showTime, until } from "./clock.js";
import { form, forget, mine } from "./ask.js";
import { loud, player, wave } from "./sound.js";

const $ = (q) => document.querySelector(q), el = (tag, props = {}) => Object.assign(document.createElement(tag), props), id = location.pathname.split("/")[2];
const text = (q, t) => { const e = $(q); e.textContent = t ?? ""; e.hidden = !t; };
const j = stand($(".suit"), { guests: GUESTS, high: 28, spread: 330, label: "Marv’s jacket, with a red stone for this message" });
const lose = (left) => { j.set(SEQUINS - left, true); j.redraw(); }, nowLeft = () => SEQUINS - Math.floor(SEQUINS * Math.min(1, Math.max(0, (showTime() - START) / (END - START))) + 1e-6);
let g = null, reply = null, wait = 0, tries = 0;

function actions() {
  const box = $("[data-actions]"), own = mine().find((m) => m.id === id), list = [];
  if (g.from && !own) {
    reply ??= form((sent) => { location.href = `/m/${sent.id}`; }, { who: g.from, from: g.who, city: { city: g.fromCity, zone: g.fromZone }, fromCity: { city: g.city, zone: g.zone } });
    const b = el("button", { className: "btn btn-main", type: "button", textContent: `Answer ${g.from}` }); b.addEventListener("click", () => reply.open()); list.push(b);
  }
  if (own) {
    const url = location.href.split(/[?#]/)[0], c = el("button", { className: "btn btn-main", type: "button", textContent: g.from ? `Copy the link for ${g.who}` : "Copy the link" }), was = c.textContent;
    c.addEventListener("click", async () => { try { await navigator.clipboard.writeText(url); c.textContent = "Copied"; } catch { text("[data-fine]", url); } setTimeout(() => (c.textContent = was), 1600); }); list.push(c);
    const t = el("button", { className: "link", type: "button", textContent: "Take it back" }); let sure = false;
    t.addEventListener("click", async () => {
      if (!sure) { sure = true; t.textContent = "Yes, take it back for good"; setTimeout(() => { if (sure) { sure = false; t.textContent = "Take it back"; } }, 5000); return; }
      sure = false; try { await ask(`/api/messages/${id}`, { method: "DELETE", headers: { "X-Key": own.key } }); forget(id); gone("You took it back.", "Marv has forgotten it, and this recording is gone."); } catch (e) { text("[data-fine]", e.message); t.textContent = "Take it back"; }
    }); list.push(t);
  } else if (!g.from || g.text) { const a = el("a", { className: g.from ? "link" : "btn btn-main", href: "/app", textContent: "See the whole show" }); list.push(a); }
  box.replaceChildren(...list);
}
function gone(title, lead) {
  clearTimeout(wait); text("[data-state]"); text("[data-title]", title); $("[data-clock]").hidden = $("[data-player]").hidden = true; text("[data-text]"); text("[data-lead]", lead); text("[data-fine]");
  $("[data-actions]").replaceChildren(el("a", { className: "btn btn-main", href: "/", textContent: "Go to Marv" })); lose(0);
}
function ready() {
  $("[data-clock]").hidden = true; text("[data-state]", `${g.late ? `${g.city}, already in 2027` : `Midnight in ${g.city}`}${g.example ? ". An example" : ""}`); text("[data-title]", g.from ? `${g.who}, this is from ${full(g.from)}` : `${g.who}, this one is yours.`);
  text("[data-text]", g.text); text("[data-lead]"); $("[data-player]").hidden = false; lose(g.left ?? 0);
  text("[data-fine]", `Recorded with ${(g.left ?? 0).toLocaleString("en-US")} of 3,800 sequins left. The link keeps working.`);
  const time = $("[data-player] .mono"), mmss = (t) => `0:${String(Math.max(0, Math.round(t))).padStart(2, "0")}`; let draw = () => {}, was = 0; time.textContent = mmss(g.seconds);
  const p = player($(".play"), { src: g.sound, name: "the message", note: $("[data-fine]"), at(t, on) { draw(on ? t : 0); time.textContent = mmss(on ? g.seconds - t : g.seconds); const v = loud(g.peaks, t); if (on && v > 0.16 && Math.abs(t - was) > 0.12) { was = t; j.talk(0.25 + v); } } });
  draw = wave($("[data-player] .wave"), g.peaks, g.seconds, (t) => p.seek(t)); actions();
}
function waiting() {
  const ms = until(g.at), clock = $("[data-clock]");
  if (g.late || ms <= 0) {
    clock.hidden = true; text("[data-state]", g.failed ? "Something went wrong" : "He’s at the microphone"); text("[data-title]", g.from ? `${g.who}, he’s about to say it.` : `${g.who}, he’s about to say your name.`);
    text("[data-lead]", g.failed || tries > 20 ? "It’s taking longer than it should. The message is safe, look again in a few minutes." : "A few seconds. He was awake all night."); wait = setTimeout(load, tries++ > 20 ? 15_000 : 1500); return;
  }
  clock.hidden = false; put(clock, ms); wait = setTimeout(waiting, 250);
}
async function load() {
  try { g = await ask(`/api/messages/${id}`); }
  catch (e) { return e.status === 404 ? gone("There’s no message here.", "Maybe it was taken back, or a letter fell out of the link.") : (text("[data-title]", "He can’t be reached right now."), text("[data-lead]", "The message is safe. This page keeps trying."), (wait = setTimeout(load, 5000))); }
  document.title = `${g.from ? `From ${g.from}` : `For ${g.who}`} · Marv Delray`;
  if (!j.kept.some((p) => p.guest.who)) j.sew(176, 700, { who: g.who });
  if (g.text) return ready();
  text("[data-state]", `${g.example ? "An example, for" : "For"} ${g.who} in ${g.city}`); text("[data-title]", g.from ? `${g.from} in ${g.fromCity} left something for you with Marv.` : `Marv has your name, ${full(g.who)}`);
  text("[data-lead]", `He says it when 2027 gets to ${full(g.city)} On your clock that is ${localTime(g.at)}.`); text("[data-fine]", g.onAir ? "Keep this page. It plays right here." : "It’s off the show. Only this page plays it."); lose(nowLeft()); actions(); waiting();
}
load(); setInterval(() => { if (g && !g.text && !document.hidden) lose(nowLeft()); }, 30_000);
