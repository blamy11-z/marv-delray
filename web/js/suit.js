// The jacket, drawn as clean shapes and 3,800 separate sequins. Units: 1000 wide, floor at 1080, the empty place for a head is above 60.
const HALF = {
  torso: "M558 92C610 108 690 132 742 150C766 158 770 186 762 216C748 270 739 316 738 352C732 440 706 500 702 560C704 640 736 730 744 850C746 886 736 901 704 905C632 912 568 892 547 815C531 745 512 660 505 600L500 590Z",
  sleeve: "M734 148C792 154 820 194 829 250C846 340 861 420 869 505C878 612 880 720 873 828C850 840 806 842 783 834C786 730 780 620 768 530C758 450 744 390 738 352C734 300 742 232 734 148Z",
  collar: "M541 82C578 84 606 100 617 128L648 228L600 262C584 210 570 150 556 116Z",
  lapel: "M556 112C572 160 588 214 606 262L648 226L728 184C722 306 634 470 503 596L499 588C520 440 548 280 556 112Z",
  cuff: "M784 836C806 843 850 841 872 830L871 851C848 862 808 863 786 857Z",
};
const P = Object.fromEntries(Object.entries(HALF).map(([k, d]) => [k, new Path2D(d)]));
const SIDE = [[92, 120], [150, 246], [352, 238], [560, 202], [850, 244], [910, 236]], AXIS = [[150, 778, 40], [352, 792, 52], [510, 818, 50], [830, 828, 45], [860, 828, 44]];
const mix = (t, y) => { let i = 1; while (i < t.length - 1 && t[i][0] < y) i++; const a = t[i - 1], b = t[i], k = Math.max(0, Math.min(1, (y - a[0]) / (b[0] - a[0]))); return a.map((v, j) => v + (b[j] - v) * k); };
const rnd = (i, s) => { const x = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return x - Math.floor(x); };
const RAMP = [[0, [30, 19, 12]], [0.2, [82, 50, 20]], [0.45, [176, 116, 38]], [0.68, [235, 178, 82]], [0.86, [255, 226, 158]], [1, [255, 250, 232]]];
const tone = (v, r = RAMP) => { let i = 1; while (i < r.length - 1 && r[i][0] < v) i++; const [a, ca] = r[i - 1], [b, cb] = r[i], k = Math.max(0, Math.min(1, (v - a) / (b - a))); return ca.map((c, j) => Math.round(c + (cb[j] - c) * k)); };
const RUBY = [[0, [60, 6, 14]], [0.4, [170, 22, 38]], [0.75, [255, 92, 96]], [1, [255, 226, 220]]];
// the back of a sequin: brush the jacket and it turns over
const NIGHTBLUE = [[0, [14, 17, 32]], [0.2, [34, 43, 82]], [0.45, [74, 94, 158]], [0.68, [134, 158, 220]], [0.86, [202, 216, 250]], [1, [248, 250, 255]]];
const LEVELS = 18;
// The microphone and its stand are a picture (scripts/mic.html): 500 by 1220 units, its left edge at 560, its top at -90.
const MIC = new Image(); MIC.src = "/img/mic.webp"; const micReady = MIC.decode().catch(() => {});

/** Lays the sequins on the cloth in staggered rows until there are exactly `count` of them. */
function lay(count) {
  const c = document.createElement("canvas").getContext("2d"), on = (k, x, y) => c.isPointInPath(P[k], 500 + Math.abs(x - 500), y);
  const fill = (s) => { const out = [], dy = s * 0.86; let row = 0;
    for (let y = 96; y < 906; y += dy, row++) for (let x = 120 + (row % 2) * s / 2; x < 880; x += s) {
      const yy = y + 9 * Math.cos((x - 500) / 170); const sleeve = on("sleeve", x, yy) && !on("torso", x, yy), torso = on("torso", x, yy) && !on("lapel", x, yy) && !on("collar", x, yy);
      if (sleeve || (torso && (y > 588 || Math.abs(x - 500) > (590 - yy) * 0.118 + 14))) out.push([x, yy, sleeve ? 1 : 0]); }
    return out; };
  let lo = 4, hi = 60; for (let i = 0; i < 18; i++) { const m = (lo + hi) / 2; if (fill(m).length >= count) lo = m; else hi = m; }
  const all = fill(lo), out = all.slice(0); while (out.length > count) out.splice(Math.floor(rnd(out.length, 9) * out.length), 1);
  const pts = out.map(([x, y, sl], i) => { let u; if (sl) { const [, ax, hw] = mix(AXIS, y); u = (Math.abs(x - 500) + 500 - ax) / hw * Math.sign(x - 500); } else u = (x - 500) / mix(SIDE, y)[1];
    const fold = sl ? 0.16 * Math.sin(y * 0.034 + x * 0.01) : 0.12 * Math.sin(y * 0.018 + Math.abs(x - 500) * 0.03) * (y > 420 ? 1 : 0.4);
    let nx = Math.max(-1, Math.min(1, u)) * 0.92 + fold + (rnd(i, 1) - 0.5) * 0.5, ny = (y < 240 ? -0.62 * (240 - y) / 120 : -(y - 330) / 1500) + (rnd(i, 2) - 0.5) * 0.5, nz = Math.sqrt(Math.max(0.05, 1 - nx * nx - ny * ny)); const l = Math.hypot(nx, ny, nz);
    return { x, y, sl, nx: nx / l, ny: ny / l, nz: nz / l, key: -y + (rnd(i, 3) - 0.5) * 430 + (sl ? 40 : 0) }; });
  [...pts].sort((a, b) => a.key - b.key).forEach((p, i) => { p.rank = i; });
  pts.sort((a, b) => a.sl === b.sl ? b.y - a.y : b.sl - a.sl); return { pts, s: lo };
}

export function suit({ count = 3800, floor = 1080, spread = 300, high = 44, mic = true, bow = ["#4c0d15", "#98252f", "#bf4149"], cloth = ["#11131f", "#1b1e2f"], satin = ["#0a0c15", "#191c2b", "#474d69", "#22263a", "#0f111c"], guests = [], sewnIn = 0 } = {}) {
  const { pts, s } = lay(count), byRank = [...pts].sort((a, b) => a.rank - b.rank), falling = [];
  const heap = Array.from({ length: count }, (_, i) => { const u = (rnd(i, 5) + rnd(i, 6) + rnd(i, 7)) / 1.5 - 1, h = high * Math.exp(-u * u * 5.5); return [500 + u * spread, floor - rnd(i, 8) * h * Math.min(1, 0.25 + i / count), rnd(i, 10)]; });
  let k = 0, sprites = null, layers = null, lost = 0, pend = 0, last = 0, lightX = -0.35, aim = -0.35, boost = 0, born = sewnIn, sway = 0, waves = [], brushed = false;
  for (const p of pts) { p.f = 0; p.hold = 0; p.dc = Math.hypot(p.x - 500, p.y - 130); p.wait = (906 - p.y) / 812 * 0.75 + rnd(p.rank, 21) * 0.35; }
  const kept = guests.map(([x, y, g]) => { let b = null, bd = 1e9; for (const p of pts) { const d = (p.x - x) ** 2 + (p.y - y) ** 2; if (d < bd && !p.guest) { bd = d; b = p; } } b.guest = g; return b; });

  const disc = (r, rgb, v, hole = true) => { const n = Math.ceil(r * 2 + 4), c = document.createElement("canvas"); c.width = c.height = n; const x = c.getContext("2d"), m = n / 2, [a, b, d] = rgb, css = (f) => `rgb(${Math.min(255, a * f)},${Math.min(255, b * f)},${Math.min(255, d * f)})`;
    const g = x.createLinearGradient(m, m - r, m, m + r); g.addColorStop(0, css(1.18)); g.addColorStop(0.55, css(1)); g.addColorStop(1, css(0.62)); x.fillStyle = g; x.beginPath(); x.arc(m, m, r, 0, 7); x.fill();
    if (r > 2.2) { x.lineWidth = Math.max(0.5, r * 0.13); x.strokeStyle = `rgba(20,10,4,${0.5 - v * 0.25})`; x.stroke(); if (hole) { x.fillStyle = `rgba(20,10,4,${0.55 - v * 0.3})`; x.beginPath(); x.arc(m, m - r * 0.25, r * 0.15, 0, 7); x.fill(); } } return c; };
  // a rhinestone: a ring of facets around a flat table, one glint
  const gem = (r, v, halo) => { const n = Math.ceil(r * 5), c = document.createElement("canvas"); c.width = c.height = n; const x = c.getContext("2d"), m = n / 2, css = (q) => `rgb(${tone(Math.max(0, Math.min(1, q)), RUBY).join()})`; const g = x.createRadialGradient(m, m, r * 0.6, m, m, r * 2.4); g.addColorStop(0, "rgba(255,70,84,.42)"); g.addColorStop(1, "rgba(255,70,84,0)"); if (halo) { x.fillStyle = g; x.fillRect(0, 0, n, n); }
    const F = 8, at = (i, q) => [m + Math.cos((i + 0.5) / F * 6.2832) * q, m + Math.sin((i + 0.5) / F * 6.2832) * q]; for (let i = 0; i < F; i++) { x.fillStyle = css(0.34 + v * 0.3 + 0.3 * Math.cos((i + 1) / F * 6.2832 + 2.3) + (i % 2) * 0.1); x.beginPath(); x.moveTo(...at(i, r)); x.lineTo(...at(i + 1, r)); x.lineTo(...at(i + 1, r * 0.52)); x.lineTo(...at(i, r * 0.52)); x.closePath(); x.fill(); }
    x.fillStyle = css(0.5 + v * 0.4); x.beginPath(); for (let i = 0; i < F; i++) x.lineTo(...at(i, r * 0.54)); x.closePath(); x.fill(); x.fillStyle = `rgba(255,255,255,${0.45 + v * 0.55})`; x.beginPath(); x.ellipse(m - r * 0.34, m - r * 0.42, r * 0.26, r * 0.15, -0.7, 0, 7); x.fill(); return c; };
  const twin = (c, f) => { f(); c.save(); c.translate(1000, 0); c.scale(-1, 1); f(); c.restore(); };
  function build(kk) {
    k = kk; const r = s * 0.6 * k; sprites = { gold: [], blue: [], ruby: [], lit: [], r };
    for (let i = 0; i < LEVELS; i++) { const v = i / (LEVELS - 1); sprites.gold.push(disc(r, tone(v), v)); sprites.blue.push(disc(r, tone(v, NIGHTBLUE), v)); sprites.ruby.push(gem(r * 1.3, v * 0.8, false)); sprites.lit.push(gem(r * 1.8, v, true)); }
    const lay2 = () => { const c = document.createElement("canvas"); c.width = Math.ceil(1000 * k); c.height = Math.ceil((floor + 80) * k); const x = c.getContext("2d"); x.scale(k, k); x.translate(0, 60); return x; }, edge = Math.max(1.2, 1.1 / k);
    const back = lay2(), sleeves = lay2(), body = lay2(), front = lay2(), stage = lay2();
    // inside of the jacket: lining, back of the collar, the label nobody was meant to see
    let g = back.createLinearGradient(0, 80, 0, 600); g.addColorStop(0, "#180609"); g.addColorStop(0.22, "#3d0d15"); g.addColorStop(1, "#1c070b"); back.fillStyle = g; back.beginPath(); back.moveTo(444, 88); back.quadraticCurveTo(500, 112, 556, 88); back.lineTo(612, 300); back.lineTo(500, 600); back.lineTo(388, 300); back.closePath(); back.fill();
    back.strokeStyle = "rgba(255,190,180,.05)"; back.lineWidth = edge; for (let i = -5; i < 6; i++) { back.beginPath(); back.moveTo(500 + i * 17, 100); back.lineTo(500 + i * 12, 600); back.stroke(); }
    back.fillStyle = "#120c0b"; back.beginPath(); back.moveTo(440, 84); back.quadraticCurveTo(500, 60, 560, 84); back.quadraticCurveTo(500, 118, 440, 84); back.fill(); back.strokeStyle = "rgba(243,232,214,.3)"; back.stroke();
    const velvet = (c, path, x0, x1) => { const v = c.createLinearGradient(x0, 0, x1, 0); v.addColorStop(0, cloth[0]); v.addColorStop(0.42, cloth[1]); v.addColorStop(1, "#090b13"); c.fillStyle = v; c.fill(P[path]); c.lineWidth = edge; c.strokeStyle = "rgba(214,222,250,.16)"; c.stroke(P[path]); };
    twin(sleeves, () => { velvet(sleeves, "sleeve", 740, 880); const w = sleeves.createLinearGradient(784, 0, 872, 0); w.addColorStop(0, "#8f8a82"); w.addColorStop(0.4, "#f4efe6"); w.addColorStop(1, "#8b857d"); sleeves.fillStyle = w; sleeves.fill(P.cuff); });
    twin(body, () => velvet(body, "torso", 500, 760));
    for (const c of [sleeves, body]) { c.fillStyle = "rgba(214,222,250,.13)"; for (const p of pts) if ((c === sleeves) === !!p.sl) { c.beginPath(); c.arc(p.x, p.y, 1.1, 0, 7); c.fill(); } } // where the thread was
    twin(front, () => { const l = front.createLinearGradient(520, 300, 690, 390); [0, 0.3, 0.55, 0.78, 1].forEach((q, i) => l.addColorStop(q, satin[i])); front.shadowColor = "rgba(0,0,0,.55)"; front.shadowBlur = 16 * k; front.shadowOffsetY = 5 * k; front.fillStyle = l; front.fill(P.lapel); front.shadowColor = "transparent"; front.strokeStyle = "rgba(214,222,250,.34)"; front.lineWidth = edge; front.stroke(P.lapel);
      const q = front.createLinearGradient(556, 100, 640, 200); q.addColorStop(0, satin[1]); q.addColorStop(0.5, satin[2]); q.addColorStop(1, satin[1]); front.fillStyle = q; front.fill(P.collar); front.stroke(P.collar); });
    const weave = (path, gap, a) => twin(front, () => { front.save(); front.clip(path); front.lineWidth = 1; for (const [c, o] of [["255,236,220", 0], ["0,0,0", gap / 2]]) { front.strokeStyle = `rgba(${c},${a})`; for (let q = 380; q < 1000; q += gap) { front.beginPath(); front.moveTo(q + o, 70); front.lineTo(q + o - 190, 610); front.stroke(); } } front.restore(); });
    weave(P.lapel, 5, 0.07); weave(P.collar, 5, 0.06);
    // one button
    const b = front.createRadialGradient(494, 606, 1, 500, 612, 13); b.addColorStop(0, "#fff1cc"); b.addColorStop(0.5, "#c08a35"); b.addColorStop(1, "#4b2f0f"); front.fillStyle = b; front.beginPath(); front.arc(500, 612, 11, 0, 7); front.fill();
    // bow tie
    const wing = new Path2D("M514 124C548 92 588 78 606 86C616 92 618 164 606 172C586 180 548 160 514 136Z"); twin(front, () => { const w = front.createLinearGradient(512, 84, 540, 178); w.addColorStop(0, bow[2]); w.addColorStop(0.36, bow[1]); w.addColorStop(1, bow[0]); front.shadowColor = "rgba(0,0,0,.5)"; front.shadowBlur = 14 * k; front.shadowOffsetY = 6 * k; front.fillStyle = w; front.fill(wing); front.shadowColor = "transparent"; front.strokeStyle = "rgba(255,214,206,.4)"; front.lineWidth = edge; front.stroke(wing); front.strokeStyle = "rgba(40,2,8,.45)"; front.lineWidth = edge * 1.5; front.beginPath(); front.moveTo(520, 128); front.quadraticCurveTo(552, 116, 578, 104); front.moveTo(520, 132); front.quadraticCurveTo(552, 140, 582, 152); front.stroke(); });
    weave(wing, 6, 0.08);
    const kn = front.createLinearGradient(0, 108, 0, 152); kn.addColorStop(0, bow[2]); kn.addColorStop(0.5, bow[1]); kn.addColorStop(1, bow[0]); front.fillStyle = kn; front.beginPath(); front.roundRect(484, 107, 32, 45, 10); front.fill(); front.strokeStyle = "rgba(255,214,206,.4)"; front.lineWidth = edge; front.stroke();
    if (mic && MIC.complete && MIC.naturalWidth) stage.drawImage(MIC, 560 - 18, -90, 500, 1220);
    layers = [back, sleeves, body, front, stage].map((x) => x.canvas);
  }
  /** Draws into ctx, whose origin is moved to where unit (0,-60) should be. dt in seconds. */
  function draw(ctx, dt, t) {
    lightX += (aim + 0.42 * Math.sin(t * 0.55) - lightX) * Math.min(1, dt * 3); boost *= Math.exp(-dt * 4); if (born) born = Math.max(0, born - dt); sway = 5 * Math.sin(t * 0.8) + 3 * Math.sin(t * 1.27);
    for (let i = waves.length - 1; i >= 0; i--) { waves[i].r += dt * 820; if (waves[i].r > 1000) waves.splice(i, 1); }
    let hx = lightX, hy = -0.42, hz = 1.55; const hl = Math.hypot(hx, hy, hz); hx /= hl; hy /= hl; hz /= hl; const { gold, blue, ruby, lit } = sprites, w = gold[0].width / 2, Y = 60 * k, T = sewnIn - born;
    const lvl = (p) => { const d = p.nx * hx + p.ny * hy + p.nz * hz, sp = Math.max(0, d) ** 26; let v = 0.15 + 0.4 * Math.max(0, d) ** 3 + sp * (0.62 + boost * 0.3); for (const q of waves) { const e = Math.abs(p.dc - q.r) / 80; if (e < 1) v += q.a * (1 - e) * (1 - q.r / 1000) * (0.45 + 0.55 * p.nz * rnd(p.rank, 30)); } return Math.max(0, Math.min(LEVELS - 1, Math.round(v * (LEVELS - 1)))); };
    const one = (p) => {
      if (born) { const e = Math.max(0, Math.min(1, (T - p.wait) / 0.8)), q = 1 - (1 - e) ** 3, [a, b] = heap[p.rank], sq = e < 1 ? Math.abs(Math.cos(e * 8 + p.rank)) : 1; if (e <= 0) { ctx.drawImage(gold[3 + (p.rank % 9)], a * k - w, b * k + Y - w * 0.62, w * 2, w * 1.24); return; }
        const x = a + (p.x - a) * q + 60 * Math.sin(e * 3.1416) * (rnd(p.rank, 22) - 0.5), y = b + (p.y - b) * q, hw = w * Math.max(0.2, sq); ctx.drawImage(gold[e < 1 ? Math.floor(5 + sq * 12) : lvl(p)], x * k - hw, y * k + Y - w, hw * 2, w * 2); return; }
      if (p.f > 0.004) { const c = Math.max(0.12, Math.abs(Math.cos(p.f * Math.PI))), set = p.f > 0.5 ? blue : gold; ctx.drawImage(set[Math.min(LEVELS - 1, lvl(p) + (c < 0.6 ? 5 : 0))], p.x * k - w, p.y * k + Y - w * c, w * 2, w * 2 * c); return; }
      ctx.drawImage(gold[lvl(p)], p.x * k - w, p.y * k + Y - w); };
    if (brushed) { brushed = false; for (const p of pts) if (p.hold > 0 || p.f > 0) { p.hold -= dt; const to = p.hold > 0 ? 1 : 0; p.f += Math.sign(to - p.f) * Math.min(Math.abs(to - p.f), dt * (to ? 5.5 : 2.2)); brushed = true; } }
    const put = (sl) => { for (const p of pts) if (p.sl === sl && p.rank >= lost && !p.guest) one(p); };
    const n = Math.max(0, lost - falling.length); for (let i = 0; i < n; i++) { const [x, y, z] = heap[i]; ctx.drawImage(gold[Math.floor(3 + z * 12)], x * k - w, y * k + Y - w * 0.62, w * 2, w * 1.24); }
    // he leans a little: everything above the hem moves with him, the microphone and the floor do not
    const m = ctx.getTransform(); ctx.transform(1, 0, -sway / 820, 1, sway * 965 / 820 * k, 0);
    ctx.drawImage(layers[0], 0, 0); ctx.drawImage(layers[1], 0, 0); put(1); ctx.drawImage(layers[2], 0, 0); put(0); ctx.drawImage(layers[3], 0, 0);
    if (T >= 1.3 || !born) for (const p of kept) { const q = p.guest.who ? lit : ruby, rw = q[0].width / 2; ctx.drawImage(q[Math.max(p.guest.who ? 9 : 4, lvl(p))], p.x * k - rw, p.y * k + Y - rw); }
    ctx.setTransform(m); ctx.drawImage(layers[4], 0, 0);
    for (let i = falling.length - 1; i >= 0; i--) { const f = falling[i]; f.t += dt; const e = f.t / f.d; if (e >= 1) { falling.splice(i, 1); continue; } const y = f.y + (floor - 6 - f.y) * e * e, x = f.x + f.dx * e + 10 * Math.sin(e * 9 + f.a), sq = Math.abs(Math.cos(e * 11 + f.a)); ctx.drawImage(gold[Math.floor(4 + sq * 13)], x * k - w * Math.max(0.2, sq), y * k + Y - w, w * 2 * Math.max(0.2, sq), w * 2); }
  }
  return { pts, kept, s, build, draw, get lost() { return lost; }, get k() { return k; },
    set(v, quick) { v = Math.max(0, Math.min(count, Math.round(v))); if (v > lost && !quick) for (let i = lost; i < v; i++) { const p = byRank[i]; if (!p.guest && falling.length < 700) falling.push({ x: p.x, y: p.y, dx: (rnd(i, 11) - 0.5) * 190, a: rnd(i, 12) * 6, t: 0, d: 0.7 + (floor - p.y) / 1500 + rnd(i, 13) * 0.3 }); } if (v < lost || quick) falling.length = 0; lost = v; },
    sew(x, y, g) { let b = null, bd = 1e9; for (const p of pts) { const d = (p.x - x) ** 2 + (p.y - y) ** 2; if (d < bd && !p.guest) { bd = d; b = p; } } b.guest = g; kept.push(b); return b; },
    look(x) { aim = x; }, speak() { boost = 1; }, get light() { return lightX; },
    /** One word leaves the collar as a ring of light. */
    talk(a = 0.5) { if (waves.length < 7) waves.push({ r: 0, a }); },
    /** Turns the sequins over under (x, y), in units. They turn back by themselves. */
    brush(x, y, r = 74) { for (const p of pts) { const d = Math.hypot(p.x - x, p.y - y); if (d < r) { p.hold = 1.1 + 1.3 * (1 - d / r) + rnd(p.rank, 31) * 0.5; brushed = true; } } } };
}
/** Puts a suit on its own canvas inside host; the canvas is 1000 by (floor + 100) units and keeps the frame rate only while it is seen. */
export function stand(host, opts = {}) {
  const floor = opts.floor ?? 1080, still = matchMedia("(prefers-reduced-motion: reduce)").matches, j = suit(still ? { ...opts, sewnIn: 0 } : opts), c = document.createElement("canvas"), x = c.getContext("2d"); c.setAttribute("role", "img"); c.setAttribute("aria-label", opts.label ?? "An empty sequined jacket at a microphone"); c.style.cssText = "display:block;width:100%;height:100%"; host.append(c);
  let seen = true, was = 0, dirty = true, awake = 0; const size = () => { const r = host.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1); c.width = Math.round(r.width * d); c.height = Math.round(r.height * d); if (c.width && c.height) j.build(c.width / 1000); dirty = true; };
  new ResizeObserver(size).observe(host); size(); if (opts.mic !== false) micReady.then(size); new IntersectionObserver((e) => { seen = e[0].isIntersecting; }).observe(c);
  addEventListener("pointermove", (e) => { const r = c.getBoundingClientRect(); j.look(Math.max(-1, Math.min(1, (e.clientX - r.left - r.width / 2) / innerWidth * 1.6))); }, { passive: true });
  if (!still) c.addEventListener("pointermove", (e) => { const r = c.getBoundingClientRect(), u = 1000 / r.width; awake = performance.now() + 4500; j.brush((e.clientX - r.left) * u, (e.clientY - r.top) * u - 60); }, { passive: true });
  (function f(t) { requestAnimationFrame(f); if (!seen || document.hidden || !c.width || !c.height) return; const dt = Math.min(0.05, (t - was) / 1000 || 0.016); was = t; if ((still || (opts.calm && t > awake)) && !dirty) return; dirty = false; x.clearRect(0, 0, c.width, c.height); j.draw(x, still ? 0 : dt, still ? 0.6 : t / 1000); })(0);
  return Object.assign(j, { redraw() { dirty = true; }, /** A calm suit moves only while it has a reason to. */ wake(ms = 1500) { awake = performance.now() + ms; }, still, place: (p) => [p.x / 1000 * c.clientWidth, (p.y + 60) / 1000 * c.clientWidth] });
}
