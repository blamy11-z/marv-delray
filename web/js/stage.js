// The first screen: one jacket, one night, one message that travels from Tokyo to Chicago.
import { stand } from "./suit.js";
import { taken, said } from "./words.js";
import { NIGHT, SEQUINS, midnightOf, passed } from "./midnights.js";

const nf = (n) => n.toLocaleString("en-US"), wait = (ms) => new Promise((r) => setTimeout(r, ms));
export const GUESTS = [[330, 690, {}], [655, 735, {}], [806, 430, {}], [640, 860, {}], [380, 470, {}], [845, 690, {}], [590, 650, {}], [300, 840, {}], [215, 380, {}]];
const SPOTS = [[176, 700], [214, 778], [150, 770], [222, 640], [146, 626]];
const NAMED = { Kiritimati: "first-u", Tokyo: "mid", Dubai: "mid", London: "mid", "New York": "big", "Los Angeles": "mid", "Baker Island": "last-u" };
const SAMPLE = { from: "Sam", fromCity: "Tokyo", fromZone: "Asia/Tokyo", who: "Dana", city: "Chicago", zone: "America/Chicago", word: "Sorry about the lamp. Call me when you’re up." };

// What the page says when you drag through a night that has not happened yet. Afterwards his real lines take their place.
const OWN = {
  Kiritimati: "Good evening, Kiritimati. First midnight of the night. The jacket is full, the voice is fresh, nothing can go wrong.",
  Tokyo: "Tokyo. You look wonderful. I can’t see you, but I’ve said it eight times tonight and I stand by it.",
  London: "London, good evening. I had a left sleeve when we started. If you find it, it’s sentimental.",
  "New York": "New York, hello. This is my thirtieth midnight tonight. The jacket and I are no longer speaking.",
  "Los Angeles": "Los Angeles. You people understand sequins. Please look away.",
  "Baker Island": "Baker Island. Nobody lives here. Nobody’s in the jacket. Best room of the night.",
};
const spare = (m) => OWN[m.city] ?? (m.n < 10 ? `Hello, ${m.city}. Midnight number ${m.n}. I feel terrific. Ask me again in twenty hours.` : m.n < 20 ? `${m.city}, good evening. That’s ${m.n} midnights. I’ve started naming the sequins as they go.` : m.n < 30 ? `${m.city}. Don’t applaud, the vibration isn’t good for the jacket.` : `${m.city}, my friends. Number ${m.n}. I’m mostly lining now, and I’ve never felt closer to an audience.`);

export function stage(first) {
  const $ = (q) => first.querySelector(q), scale = $(".scale"), box = $(".stand"), out = $("[data-says]"), endButton = $("[data-end]");
  const j = stand($(".suit"), { guests: GUESTS, high: 28, spread: 330, sewnIn: 2.1, label: "An empty gold sequined jacket with a red bow tie. A microphone points at the place where a head would be." });
  const real = new Map(); // midnight number -> what he really said there
  for (const m of NIGHT) {
    const i = document.createElement("i"); i.style.left = `${m.h / 26 * 100}%`; scale.prepend(i); m.el = i;
    if (m.city in NAMED) { const u = document.createElement("u"); u.className = NAMED[m.city]; u.textContent = m.city; u.style.left = `${m.h / 26 * 100}%`; scale.append(u); m.name = u; }
  }
  let h = 0, scene = 0, talk = 0, drip = 0, idle = 0, last = null, arc = null, ends = [], spot = 0;

  /** He speaks word by word, and every word leaves the collar as a ring of light. */
  async function speak(text) {
    const me = ++talk; out.classList.remove("off");
    if (j.still) { out.textContent = text; return true; }
    const words = text.split(" ").map((t) => Object.assign(document.createElement("span"), { textContent: t }));
    out.replaceChildren(...words.flatMap((s) => [s, " "]));
    for (const [i, s] of words.entries()) {
      if (me !== talk) return false;
      s.className = "in"; j.talk(0.34 + 0.3 * Math.random()); if (i % 4 === 0) j.speak();
      await wait(/[.!?]”?$/.test(s.textContent) ? 330 : /[,:]$/.test(s.textContent) ? 190 : 88);
    }
    return me === talk;
  }
  const hush = () => { talk++; out.classList.add("off"); };
  const line = () => { const m = NIGHT[passed(h) - 1]; return last && m === midnightOf(last.zone) ? said(last) : real.get(m.n) ?? spare(m); };

  function at(v, quick) {
    clearInterval(drip); h = Math.max(0, Math.min(26, v));
    const n = passed(h), m = NIGHT[n - 1], lost = Math.floor(h / 26 * SEQUINS + 1e-6);
    j.set(lost, quick); j.redraw(); scale.style.setProperty("--p", h / 26);
    scale.setAttribute("aria-valuenow", h.toFixed(1)); scale.setAttribute("aria-valuetext", `Hour ${h.toFixed(1)}, ${m.city}, midnight ${n} of 38`);
    $("[data-left]").textContent = nf(SEQUINS - lost);
    const where = last && midnightOf(last.zone) === m && Math.abs(m.h - h) < 0.02 ? last.city : m.city; $("[data-n]").textContent = `${where}, midnight ${n} of 38`;
    for (const x of NIGHT) { x.el.classList.toggle("past", x.h <= h); x.name?.classList.toggle("on", x === m); }
    const b = $(".bead"), t = arc ? (h - arc[0]) / (arc[1] - arc[0]) : -1; b.classList.toggle("on", t >= 0 && t < 1);
    if (t >= 0 && t <= 1) { b.style.left = `${h / 26 * 100}%`; b.style.top = `${-44 + (1 - t) ** 2 * 44 + 2 * t * (1 - t) * -8 + t * t * 44}px`; }
  }
  function go(to, ms) {
    const me = scene; hush(); if (j.still) { at(to, true); return Promise.resolve(true); }
    const a = h, t0 = performance.now();
    return new Promise((r) => { (function f(t) { if (me !== scene) return r(false); const p = Math.min(1, Math.max(0, (t - t0) / ms)), e = p < 0.5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2; at(a + (to - a) * e); p < 1 ? requestAnimationFrame(f) : r(true); })(t0); });
  }
  const dripping = () => { clearInterval(drip); if (!j.still && h > 0 && h < 26) drip = setInterval(() => { if (document.hidden || j.lost >= SEQUINS - 1) return; j.set(j.lost + 1); $("[data-left]").textContent = nf(SEQUINS - j.lost); }, 1700); };

  /** The label on the sleeve. */
  function tag(p) {
    const [x, y] = j.place(p), lx = -34, ly = y + 92, g = p.guest; // low enough to stay clear of the line under the buttons
    $(".guest").style.cssText = `left:${lx}px;top:${ly}px`; $(".guest b").textContent = g.from ? `For ${g.who} in ${g.city}` : `${g.who}, ${g.city}`; $(".guest span").textContent = g.from ? `from ${g.from} in ${g.fromCity}` : "on the list";
    $(".tie path").setAttribute("d", `M${lx} ${ly}H${lx + 22}L${x - 4} ${y + 5}`); box.classList.remove("quiet");
  }
  /** The thread over the night and the two names under it. */
  function thread(g) {
    ends.forEach((e) => e.remove()); ends = [];
    const b = midnightOf(g.zone).h, a = g.from ? midnightOf(g.fromZone).h : b; arc = g.from && a < b ? [a, b] : null;
    $(".arc path").setAttribute("d", arc ? `M${a} 44Q${(a + b) / 2} -8 ${b} 44` : "");
    for (const [who, c, v] of arc ? [[g.from, g.fromCity, a], [g.who, g.city, b]] : [[g.who, g.city, b]]) {
      const u = document.createElement("u"), n = document.createElement("b"); n.textContent = who; u.className = `who${v < 2 ? " first-u" : v > 24 ? " last-u" : ""}`; u.append(n, `, ${c}`); u.style.left = `${v / 26 * 100}%`; scale.append(u); ends.push(u);
    }
    clash();
  }
  function clash() {
    ends.forEach((e) => { e.style.transform = ""; e.classList.remove("gone"); });
    const box = (e) => e.getBoundingClientRect(), vw = document.documentElement.clientWidth;
    if (ends.length > 1 && box(ends[0]).right + 10 > box(ends[1]).left) { ends[0].style.transform = "translateX(-88%)"; ends[1].style.transform = "translateX(-12%)"; if (box(ends[0]).right + 8 > box(ends[1]).left) ends[0].classList.add("gone"); }
    for (const e of ends) { if (box(e).right > vw - 8) e.style.transform = "translateX(-100%)"; if (box(e).left < 8) e.style.transform = "none"; }
    for (const m of NIGHT) if (m.name) { const q = box(m.name); m.name.classList.toggle("gone", ends.some((e) => { const t = box(e); return !e.classList.contains("gone") && q.left < t.right + 14 && q.right > t.left - 14; })); }
  }
  /** The message leaves its midnight and is sewn on. */
  function fly(from, p) {
    if (j.still) return Promise.resolve();
    const o = first.getBoundingClientRect(), s = scale.getBoundingClientRect(), c = $(".suit").getBoundingClientRect(), [gx, gy] = j.place(p);
    const x0 = s.left - o.left + from / 26 * s.width, y0 = s.top - o.top, x1 = c.left - o.left + gx, y1 = c.top - o.top + gy, cx = x0 + (x1 - x0) * 0.72, cy = Math.max(y0, y1) + 4;
    $(".fly").innerHTML = `<path pathLength="1" stroke-dasharray="1 1" d="M${x0} ${y0}Q${cx} ${cy} ${x1} ${y1}"/><circle r="5.5"/>`;
    const path = $(".fly path"), dot = $(".fly circle"), t0 = performance.now();
    return new Promise((r) => { (function f(t) {
      const q = Math.min(1, Math.max(0, (t - t0) / 950)), e = 1 - (1 - q) ** 2.4; path.style.strokeDashoffset = 1 - e;
      dot.setAttribute("cx", (1 - e) ** 2 * x0 + 2 * e * (1 - e) * cx + e * e * x1); dot.setAttribute("cy", (1 - e) ** 2 * y0 + 2 * e * (1 - e) * cy + e * e * y1);
      if (q < 1) return requestAnimationFrame(f);
      dot.remove(); path.animate({ opacity: [0.8, 0] }, 700).onfinish = () => path.remove(); r();
    })(t0); });
  }
  /** One message, from the first midnight to the second. */
  async function deliver(g, { run = 3200, hold = 1000 } = {}) {
    const me = ++scene, ok = () => me === scene, to = midnightOf(g.zone).h, start = g.from ? midnightOf(g.fromZone).h : to, a = g.from && start < to ? start : 0;
    box.classList.add("quiet"); last = null; if (Math.abs(h - a) > 0.01 && !(await go(a, 900))) return;
    thread(g); const s = SPOTS[spot++ % SPOTS.length], near = (q) => (q.x - s[0]) ** 2 + (q.y - s[1]) ** 2, p = j.pts.filter((q) => !q.guest).sort((m, n) => near(m) - near(n))[0];
    const told = speak(taken(g)); await fly(a, p); if (!ok()) return;
    j.sew(p.x, p.y, g); j.talk(1); j.redraw(); tag(p); last = g; await told; if (!j.still) await wait(hold); if (!ok()) return;
    if (to > a && !(await go(to, run))) return;
    if (await speak(said(g))) dripping();
  }

  const settle = () => { clearTimeout(idle); idle = setTimeout(() => speak(line()).then((r) => r && dripping()), 260); };
  const hand = (v) => { scene++; if (!out.classList.contains("off")) hush(); at(v); settle(); }, from = (e) => { const r = scale.getBoundingClientRect(); hand((e.clientX - r.left) / r.width * 26); };
  scale.addEventListener("pointerdown", (e) => { scale.setPointerCapture(e.pointerId); from(e); }); scale.addEventListener("pointermove", (e) => { if (e.buttons) from(e); });
  scale.addEventListener("keydown", (e) => { const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 5, PageDown: -5, Home: -99, End: 99 }[e.key]; if (d) { e.preventDefault(); hand(h + d); } });
  endButton.addEventListener("click", async () => { const end = h < 25.9; endButton.textContent = end ? "Back to the evening" : "See him by morning"; scene++; if (await go(end ? 26 : 0, end ? 3400 : 1500)) speak(line()); });
  addEventListener("resize", () => requestAnimationFrame(() => { if (last) tag(j.kept.at(-1)); if (ends.length) clash(); }));

  // the first eleven seconds: the jacket sews itself together, a hand passes over it, Sam leaves a message in Tokyo, Dana hears it in Chicago
  at(0, true); const mark = $(".mark");
  if (j.still) deliver(SAMPLE);
  else setTimeout(() => {
    if (scene || h) return; const t0 = performance.now();
    (function f(t) { const p = (t - t0) / 900; if (p > 1) return; j.brush(120 + 760 * p, 200 + 620 * p, 95); requestAnimationFrame(f); })(t0);
    deliver(SAMPLE); mark.classList.add("turn"); setTimeout(() => mark.classList.remove("turn"), 1500);
  }, 2000);
  return { deliver(g) { endButton.textContent = "See him by morning"; first.scrollIntoView({ block: "start" }); return deliver(g); }, truth(shows) { for (const s of shows) real.set(s.n, s.before); } };
}
