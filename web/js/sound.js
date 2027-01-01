// One recording at a time. Every play button on the site works through here.
let current = null;
export const PLAY = '<svg class="go" viewBox="0 0 16 16" aria-hidden="true"><path d="M4.2 2.3v11.4c0 .5.5.8.9.5l8.7-5.7a.6.6 0 0 0 0-1L5.1 1.8c-.4-.3-.9 0-.9.5z"/></svg><svg class="stop" viewBox="0 0 16 16" aria-hidden="true"><rect x="3.4" y="2.6" width="3.2" height="10.8" rx="1"/><rect x="9.4" y="2.6" width="3.2" height="10.8" rx="1"/></svg>';
/** How loud he is at second t, 0 to 1. The recording carries 20 values a second, one printable character each. */
export const loud = (peaks, t) => Math.max(0, ((peaks?.charCodeAt(Math.floor(t * 20)) || 35) - 35) / 56);

/** Makes `button` play `src`. `at(t, playing)` runs on every frame while it sounds and once when it stops. When the sound does not load, `note` says so until the next press, which asks for it again. */
export function player(button, { src, at = () => {}, from = 0, name = "", note }) {
  if (!button.innerHTML) button.innerHTML = PLAY;
  let a = null, raf = 0, kept = null;
  const sorry = (on) => { if (!note || on === !!kept) return; if (on) { kept = [...note.childNodes]; note.replaceChildren("The sound didn’t load. Press play again."); } else { note.replaceChildren(...kept); kept = null; } };
  const lost = () => { button.classList.remove("busy"); me.stop(true); a = null; sorry(true); };
  const label = (on) => { button.setAttribute("aria-pressed", on); button.setAttribute("aria-label", `${on ? "Stop" : "Play"} ${name}`.trim()); };
  const me = {
    get time() { return a?.currentTime ?? 0; }, get playing() { return !!a && !a.paused; },
    async play(t = from) {
      if (current && current !== me) current.stop(true);
      current = me; sorry(false);
      if (!a) { const made = (a = new Audio(src)); a.preload = "auto"; a.addEventListener("ended", () => me.stop()); a.addEventListener("error", () => { if (a === made) lost(); }); }
      const it = a;
      if (t || a.ended) a.currentTime = t;
      button.classList.add("busy");
      try { await a.play(); } catch (e) { if (a !== it) return; if (e.name !== "AbortError") return lost(); button.classList.remove("busy"); return me.stop(); }
      button.classList.remove("busy"); if (a !== it || it.paused) return; label(true); cancelAnimationFrame(raf); // stopped again before the first sound
      (function f() { if (!me.playing) return; at(a.currentTime, true); raf = requestAnimationFrame(f); })();
    },
    /** Stops and keeps the place, until another one plays; `back` returns to the start. */
    stop(back) { a?.pause(); if (a && (back || a.ended)) a.currentTime = 0; cancelAnimationFrame(raf); label(false); at(a?.currentTime ?? 0, false); if (back && current === me) current = null; },
    seek(t) { if (!me.playing) return me.play(t); a.currentTime = t; at(t, true); },
  };
  label(false); button.addEventListener("click", () => (me.playing ? me.stop() : me.play(a && a.currentTime > 0 && !a.ended ? 0 : from)));
  return me;
}

/** Draws the recording as bars on a canvas; gold is what has already been said. Returns draw(second). */
export function wave(canvas, peaks, seconds, onSeek) {
  const x = canvas.getContext("2d"); let last = 0;
  function draw(t = last) {
    last = t; const d = Math.min(2, devicePixelRatio || 1), w = canvas.clientWidth, h = canvas.clientHeight; if (!w) return;
    if (canvas.width !== Math.round(w * d)) { canvas.width = Math.round(w * d); canvas.height = Math.round(h * d); }
    x.setTransform(d, 0, 0, d, 0, 0); x.clearRect(0, 0, w, h); const n = Math.floor(w / 5);
    for (let i = 0; i < n; i++) {
      let v = 0; const a = Math.floor(i / n * peaks.length), b = Math.max(a + 1, Math.floor((i + 1) / n * peaks.length)); for (let k = a; k < b; k++) v = Math.max(v, (peaks.charCodeAt(k) - 35) / 56);
      const bh = Math.max(2.5, v ** 0.8 * h * 0.94); x.fillStyle = (i + 0.5) / n <= t / seconds ? "#ffc46b" : "rgba(244,239,228,.26)"; x.beginPath(); x.roundRect(i * 5 + 1, (h - bh) / 2, 2.6, bh, 1.3); x.fill();
    }
  }
  new ResizeObserver(() => draw()).observe(canvas);
  if (onSeek) canvas.addEventListener("click", (e) => { const r = canvas.getBoundingClientRect(); onSeek((e.clientX - r.left) / r.width * seconds); });
  draw(0); return draw;
}
