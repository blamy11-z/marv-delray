// Plain 24 kHz mono sound as Float32Array: levels, a bell, and one track with a known zero.
export const RATE = 24000;
export const seconds = (x) => x.length / RATE;
export const silence = (s) => new Float32Array(Math.max(0, Math.round(s * RATE)));
export const fromPcm = (b) => Float32Array.from({ length: b.length >> 1 }, (_, i) => b.readInt16LE(i * 2) / 32768);
export const toPcm = (x) => { const b = Buffer.alloc(x.length * 2); for (let i = 0; i < x.length; i++) b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, x[i])) * 32767), i * 2); return b; };

/** Cuts the silence off both ends and leaves a short breath. */
export function trim(x, floor = 0.012, breath = 0.04) {
  const w = 240, loud = (i) => { let s = 0; for (let j = i; j < Math.min(x.length, i + w); j++) s += x[j] * x[j]; return Math.sqrt(s / w) > floor; };
  let a = 0, b = x.length; while (a < b && !loud(a)) a += w; while (b > a && !loud(b - w)) b -= w;
  const p = Math.round(breath * RATE); return x.slice(Math.max(0, a - p), Math.min(x.length, b + p));
}
/** Brings speech to one loudness. A meter from ffmpeg needs three seconds of sound, "Ten" lasts half a second. */
export function level(x, target = 0.11) {
  let s = 0, n = 0; for (let i = 0; i + 480 <= x.length; i += 480) { let e = 0; for (let j = 0; j < 480; j++) e += x[i + j] ** 2; if (e / 480 > 4e-4) { s += e; n += 480; } }
  const k = n ? Math.min(8, target / Math.sqrt(s / n)) : 1; return x.map((v) => Math.tanh(v * k * 1.05) / 1.05);
}
/** Pieces of speech one after another, with a rest of `pause` seconds between them. */
export function inRow(parts, pause) {
  const gap = Math.round(pause * RATE), out = new Float32Array(parts.reduce((n, p) => n + p.length, 0) + gap * (parts.length - 1)); let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length + gap; }
  return out;
}
/** A small stage bell for the moment itself: four soft partials of a warm chord. */
export function bell(gain = 0.16) {
  const x = silence(4.5); for (const [f, a, d] of [[523.25, 1, 1.5], [659.25, 0.7, 1.3], [783.99, 0.55, 1.1], [1318.5, 0.22, 0.6], [2093, 0.1, 0.3], [261.63, 0.5, 1.9]]) for (let i = 0; i < x.length; i++) { const t = i / RATE; x[i] += Math.sin(6.28318 * f * t) * a * Math.exp(-t / d) * Math.min(1, t / 0.004) * gain * 0.4; }
  return x;
}
/** Lays pieces on one track. Each piece: { at: seconds from zero, sound }. Returns the sound and where zero is. */
export function lay(pieces, tail = 0.6) {
  const first = Math.min(...pieces.map((p) => p.at)) - 0.25, end = Math.max(...pieces.map((p) => p.at + seconds(p.sound))) + tail, out = silence(end - first);
  for (const p of pieces) { const o = Math.round((p.at - first) * RATE); for (let i = 0; i < p.sound.length; i++) out[o + i] += p.sound[i]; }
  for (let i = 0; i < out.length; i++) if (Math.abs(out[i]) > 0.9) out[i] = Math.sign(out[i]) * (0.9 + 0.1 * Math.tanh((Math.abs(out[i]) - 0.9) * 8));
  return { sound: out, zero: -first };
}
/** How loud he is, 20 times a second, one printable character each, so that the jacket can glitter with the voice. */
export function peaks(x) {
  const n = RATE / 20; let s = ""; for (let i = 0; i < x.length; i += n) { let e = 0; const m = Math.min(x.length, i + n); for (let j = i; j < m; j++) e += x[j] ** 2; s += String.fromCharCode(35 + Math.min(56, Math.round(Math.sqrt(e / (m - i)) * 230))); }
  return s.replaceAll("\\", "[");
}
