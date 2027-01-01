// The one form of the site: a sentence with gaps. The two cities open a list where any city can be typed.
import { full } from "./words.js";
import { midnightOf } from "./midnights.js";
import { BIG, find, home, load } from "./cities.js";
import { showTime } from "./clock.js";

const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const clockAt = (t) => new Date(t).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }).replace(":00", "");
/** When midnight in that zone happens on the visitor's own clock. */
export function yours(zone) {
  const c = clockAt(midnightOf(zone).at);
  return c === "12 AM" ? "midnight for you too" : `${c} your time`;
}
/** Midnight has been through that zone: there is nothing to wait for, he says a message right away. */
const behind = (zone) => midnightOf(zone).at <= showTime();
/** The same with the day: "Dec 31, 10 AM your time". */
export const yoursWithDay = (zone) => `${new Date(midnightOf(zone).at).toLocaleDateString("en-US", { month: "short", day: "numeric" })}, ${clockAt(midnightOf(zone).at)} your time`;

const plain = (s) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
/** The city name with the typed part marked. Text goes in as text, never as HTML. */
function marked(name, q) {
  const b = el("b"), i = q && plain(name).length === name.length ? plain(name).indexOf(plain(q)) : -1;
  if (i < 0) b.textContent = name;
  else b.append(name.slice(0, i), el("mark", { textContent: name.slice(i, i + q.length) }), name.slice(i + q.length));
  return b;
}

/** Turns a button into a city field. */
function cityField(button, first, box, label) {
  const key = label.replace(/\W+/g, "-").toLowerCase(), field = { value: first };
  field.set = (p) => { field.value = p; button.textContent = p.city; button.setAttribute("aria-label", `${label}: ${p.city}`); };
  field.set(first);
  let pop = null, rows = [], on = 0, turn = 0;
  const outside = (e) => { if (pop && !pop.contains(e.target) && !button.contains(e.target)) close(false); };
  function close(back = true) {
    if (!pop) return;
    pop.remove(); pop = null; button.setAttribute("aria-expanded", "false"); removeEventListener("pointerdown", outside, true);
    if (back) button.focus();
  }
  const take = (p) => { field.set(p); field.taken?.(); close(); };
  function light(i, scroll = true) {
    const li = [...pop.querySelectorAll("li")];
    if (!li.length) return;
    on = i; li.forEach((l, k) => l.setAttribute("aria-selected", k === on));
    pop.querySelector("input").setAttribute("aria-activedescendant", li[on].id);
    if (scroll) li[on].scrollIntoView({ block: pop.dataset.fresh ? "center" : "nearest" }); delete pop.dataset.fresh;
  }
  async function list(q) {
    const me = ++turn, big = BIG.filter((p) => plain(p.city).startsWith(plain(q.trim()))); let got = null;
    if (q.trim()) fill(big, q, "Getting the list of cities."); // on a slow line the rows never answer an older question
    try { got = await find(q); } catch {}
    if (me !== turn || !pop) return;
    fill(got ?? big, q, got ? "No city by that name on the list. Try the nearest big one, midnight comes at the same moment." : "The full list didn’t load. Open this again, or take a big city.");
  }
  function fill(found, q, none) {
    const ul = pop.querySelector("ul"), note = pop.querySelector("p");
    rows = found;
    ul.replaceChildren(...rows.map((p, i) => {
      const li = el("li", { id: `${key}-${i}`, role: "option" }, el("span", { title: p.where ? `${p.city}, ${p.where}` : p.city }, marked(p.city, q.trim()), p.where), el("small", { textContent: behind(p.zone) ? "" : yours(p.zone) }));
      if (p.city === field.value.city && p.zone === field.value.zone) li.className = "now";
      li.addEventListener("click", () => take(p));
      li.addEventListener("pointermove", () => on !== i && light(i, false));
      return li;
    }));
    ul.hidden = !rows.length; note.hidden = !!rows.length;
    note.textContent = none;
    if (rows.length) light(q ? 0 : Math.max(0, rows.findIndex((p) => p.city === field.value.city)));
  }
  function open() {
    if (pop) return close();
    const input = el("input", { type: "text", placeholder: "Type any city", autocomplete: "off", spellcheck: false }), ul = el("ul", { id: `${key}-list`, role: "listbox" }), look = el("label");
    for (const [k, v] of Object.entries({ role: "combobox", "aria-expanded": "true", "aria-controls": ul.id, "aria-autocomplete": "list", "aria-label": label })) input.setAttribute(k, v);
    ul.setAttribute("aria-label", label);
    look.innerHTML = '<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="8.8" cy="8.8" r="5.8"/><path d="M13.2 13.2L17.5 17.5"/></svg>'; look.append(input);
    pop = el("div", { className: "pick" }, look, ul, el("p", { hidden: true }));
    pop.dataset.fresh = "1"; box.append(pop); button.setAttribute("aria-expanded", "true");
    const b = button.getBoundingClientRect(), o = box.getBoundingClientRect();
    pop.style.top = `${b.bottom - o.top + 8}px`;
    pop.style.left = `${Math.max(12, Math.min(o.width - pop.offsetWidth - 12, b.left - o.left - 16))}px`;
    input.addEventListener("input", () => list(input.value));
    input.addEventListener("keydown", (e) => {
      const step = { ArrowDown: 1, ArrowUp: -1, PageDown: 6, PageUp: -6 }[e.key], n = rows.length;
      if (step && n) { e.preventDefault(); light(Math.abs(step) === 1 ? (on + step + n) % n : Math.max(0, Math.min(n - 1, on + step))); }
      else if (e.key === "Enter") { e.preventDefault(); if (rows[on]) take(rows[on]); }
      else if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close(); }
      else if (e.key === "Tab") close(false);
    });
    addEventListener("pointerdown", outside, true);
    input.focus({ preventScroll: true }); list(""); load().catch(() => {});
  }
  button.addEventListener("click", open);
  field.close = () => close(false); field.isOpen = () => !!pop;
  return field;
}

async function post(g) {
  const r = await fetch("/api/messages", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(g), signal: AbortSignal.timeout?.(20_000) }).catch(() => null);
  const j = await r?.json().catch(() => null);
  if (!r?.ok || !j?.id) throw new Error(j?.say ?? "He can’t hear you right now. Your words are still here, try again in a minute.");
  return j;
}
/** Messages this browser has left. The key lets the sender take one back; it stays on this device. */
const SHELF = "marv.messages";
export const mine = () => { try { return JSON.parse(localStorage.getItem(SHELF)) ?? []; } catch { return []; } };
const put = (list) => { try { localStorage.setItem(SHELF, JSON.stringify(list.slice(0, 50))); } catch {} };
export const keep = (m) => put([m, ...mine().filter((x) => x.id !== m.id)]);
export const forget = (id) => put(mine().filter((x) => x.id !== id));

/** onSay gets the message once he has it. `start` fills the gaps in advance, for an answer to somebody. */
export function form(onSay, start = {}) {
  const d = el("dialog", { className: "tell" }); d.setAttribute("aria-labelledby", "tell-h");
  d.innerHTML = `<form method="dialog" novalidate><h2 id="tell-h" class="sr">Give Marv a message</h2>
    <p class="line"><span data-when-to></span> <span class="keep"><button type="button" class="gap" data-city aria-haspopup="listbox" aria-expanded="false"></button><span data-stop></span></span> <span data-for>tell</span> <input class="gap" name="who" maxlength="24" autocomplete="off" placeholder="Dana" aria-label="Their first name"><span data-other> this from <input class="gap" name="from" maxlength="24" autocomplete="off" placeholder="Sam" aria-label="Your first name"> in <span class="keep"><button type="button" class="gap" data-from-city aria-haspopup="listbox" aria-expanded="false"></button>:</span></span><span data-me hidden>.</span></p>
    <label class="words-in" data-other><span class="sr">Your words</span><textarea name="word" rows="2" maxlength="120" placeholder="Sorry about the lamp. Call me when you’re up."></textarea><output aria-hidden="true">120</output></label>
    <label class="off-air"><input type="checkbox" name="quiet"> Keep it off the show, only the link plays it</label>
    <p class="note"></p><p class="say" role="status"></p>
    <div class="actions"><button class="btn btn-main" value="ok">Give it to Marv</button><button class="link" type="button" data-solo aria-pressed="false">It’s just for me</button><button class="link away" type="button" data-away>Not now</button></div></form>
    <div class="receipt" hidden><h2 tabindex="-1"></h2><p data-when></p><div class="copy-row"><input readonly aria-label="The link to send"><button class="btn" type="button" data-copy>Copy link</button></div><p data-send></p><div class="actions"><button class="btn btn-main" type="button" data-watch>Watch him sew it on</button><a class="link" data-open>Open the link</a></div></div>`;
  document.body.append(d);
  const $ = (q) => d.querySelector(q), f = $("form"), say = $(".say"), solo = $("[data-solo]"), send = f.querySelector("[value=ok]"), note = $(".note"), left = $("output");
  const city = cityField($("[data-city]"), start.city ?? BIG[10], d, "Their city"), fromCity = cityField($("[data-from-city]"), start.fromCity ?? home(), d, "Your city");
  let me = false, got = null, busy = false, asked = "";
  if (start.who) f.who.value = start.who;
  if (start.from) f.from.value = start.from;
  // what was typed survives a reload, in this tab only
  const DRAFT = "marv.draft", typed = ["who", "from", "word"];
  try {
    const old = start.who ? null : JSON.parse(sessionStorage.getItem(DRAFT));
    if (old) { for (const k of typed) f[k].value = String(old[k] ?? "").slice(0, f[k].maxLength); f.quiet.checked = old.quiet === true; for (const [x, p] of [[city, old.city], [fromCity, old.fromCity]]) if (p?.city && midnightOf(p.zone)) x.set(p); }
  } catch {}
  const draft = () => { try { sessionStorage.setItem(DRAFT, JSON.stringify({ ...Object.fromEntries(typed.map((k) => [k, f[k].value])), quiet: f.quiet.checked, city: city.value, fromCity: fromCity.value })); } catch {} };
  city.taken = fromCity.taken = () => { draft(); words(); };
  /** The sentence and the note under it. Before that midnight he holds on to the words, after it he says them right away. */
  const words = () => {
    const late = behind(city.value.zone);
    $("[data-when-to]").textContent = late ? "It’s 2027 in" : "When midnight gets to"; $("[data-stop]").textContent = late ? "." : ",";
    $("[data-for]").textContent = me ? (late ? "Say hello to" : "say hello to") : late ? "Tell" : "tell"; $(".off-air").hidden = me || late;
    note.textContent = late ? (me ? "He says your name right away, and the recording is yours to keep." : "He says it right away. The recording stays at the link, and you can send it to them.") : me ? "He says your name at that midnight, and the recording is yours to keep." : f.quiet.checked ? "He records it for that midnight. Only somebody with the link can play it." : "He says it at that midnight, on the show if there’s room. The link you send plays it either way, and it stays.";
  };
  function set(v) {
    me = v; solo.setAttribute("aria-pressed", v); solo.textContent = v ? "It’s for someone else" : "It’s just for me";
    d.querySelectorAll("[data-other]").forEach((e) => (e.hidden = v)); $("[data-me]").hidden = !v; say.textContent = ""; words();
  }
  const count = () => (left.textContent = 120 - f.word.value.length);
  words(); count(); f.addEventListener("input", (e) => { draft(); if (e.target.name === asked && e.target.value.trim()) asked = say.textContent = ""; }); f.quiet.addEventListener("change", words); f.word.addEventListener("input", count);
  f.word.addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); f.requestSubmit(send); } });
  solo.addEventListener("click", () => { set(!me); f.who.focus(); });
  $("[data-away]").addEventListener("click", () => d.close());
  f.addEventListener("submit", async (e) => {
    e.preventDefault(); if (busy) return;
    const v = (k) => f[k].value.replace(/\s+/g, " ").trim(), stop = (k, t) => { asked = k; say.textContent = t; f[k].focus(); };
    if (!v("who")) return stop("who", me ? "What’s your name? He needs something to say." : "Who is it for? He needs a name to say.");
    if (!me && !v("from")) return stop("from", "Who is it from? They’ll want to know.");
    const to = city.value, at = fromCity.value, g = { who: v("who"), city: to.city, zone: to.zone, from: me ? "" : v("from"), fromCity: me ? "" : at.city, fromZone: me ? "" : at.zone, word: me ? "" : v("word"), quiet: !me && f.quiet.checked };
    busy = true; send.disabled = true; send.textContent = "Handing it over"; say.textContent = "";
    try { const r = await post(g); got = { ...g, id: r.id, late: !!r.late }; keep({ ...got, key: r.key, made: Date.now() }); receipt(); f.word.value = ""; count(); draft(); }
    catch (err) { say.textContent = err.message; }
    busy = false; send.disabled = false; send.textContent = "Give it to Marv";
  });
  function receipt() {
    const g = got, url = `${location.origin}/m/${g.id}`, alone = !g.from;
    f.hidden = true; $(".receipt").hidden = false;
    $(".receipt h2").textContent = alone ? `You’re on the list, ${full(g.who)}` : `He has it, ${full(g.from)}`;
    $("[data-when]").replaceChildren(...(g.late ? [`Midnight has already been through ${g.city}, so he is saying it now. Give him about ten seconds.`] : [`${alone ? "You hear" : `${g.who} hears`} it when 2027 gets to ${g.city}: `, el("span", { className: "when", textContent: `${yoursWithDay(g.zone)}.` })]));
    $(".copy-row input").value = url; $("[data-open]").href = url; $("[data-copy]").textContent = "Copy link";
    $("[data-send]").textContent = g.late ? `The recording stays at this link${alone ? "." : `, so ${g.who} can play it any time.`}` : alone ? "Keep this link. It counts down to that midnight, and then it plays." : `Send ${g.who} this link now. It counts down to that midnight, and then it plays.`;
    $("[data-watch]").textContent = g.late ? "Hear it" : "Watch him sew it on"; $("[data-open]").hidden = g.late;
    $(".receipt h2").focus();
  }
  $("[data-copy]").addEventListener("click", async (e) => {
    const i = $(".copy-row input"), b = e.currentTarget;
    try { await navigator.clipboard.writeText(i.value); } catch { i.select(); document.execCommand("copy"); }
    b.textContent = "Copied"; setTimeout(() => (b.textContent = "Copy link"), 1600);
  });
  $("[data-watch]").addEventListener("click", () => d.close());
  /** `to` is the city it starts with, `alone` is the form for one person. */
  function open({ to, alone } = {}) {
    if (to) { city.set(to); draft(); } if (alone !== undefined) set(alone); else words();
    f.hidden = false; $(".receipt").hidden = true; say.textContent = "";
    if (!d.open) d.showModal();
    (!f.who.value ? f.who : !me && !f.from.value ? f.from : me ? f.who : f.word).focus();
  }
  d.addEventListener("cancel", (e) => { if (city.isOpen() || fromCity.isOpen()) { e.preventDefault(); city.close(); fromCity.close(); } });
  d.addEventListener("close", () => { city.close(); fromCity.close(); if (got) { const g = got; got = null; onSay(g); } });
  let down = null;
  d.addEventListener("pointerdown", (e) => { down = e.target; });
  d.addEventListener("click", (e) => { if (e.target === d && down === d && !f.word.value.trim()) d.close(); });
  document.addEventListener("click", (e) => { if (e.target.closest("[data-sew]")) { e.preventDefault(); open({ alone: false }); } });
  return { open };
}
