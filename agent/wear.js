// How tired he is. Counted here, never by the model: the same hour always gives the same jacket and the same voice.
import { HOURS, SEQUINS, fallen, hoursAwake } from "./night.js";

export const STAGES = [
  { until: 5, name: "fresh", tell: "Fresh, over-rehearsed, full voice. Believes this will be the greatest night in show business." },
  { until: 11, name: "warm", tell: "Still a professional, but the first cracks: he has started talking to the jacket and counting what falls off it." },
  { until: 17, name: "loose", tell: "Tired and honest. Forgets how he started a sentence. Takes the lost sequins personally." },
  { until: 22, name: "raw", tell: "Very tired, hoarse, tender. Short sentences. Suddenly means every word." },
  { until: Infinity, name: "lining", tell: "Almost nothing left but the lining. Whispering, happy, no more show voice. The kindest he has been all night." },
];

export function wear(t) {
  const hour = hoursAwake(t), k = hour / HOURS, gone = fallen(t);
  return {
    hour: Math.round(hour * 100) / 100, gone, left: SEQUINS - gone, stage: STAGES.find((s) => hour < s.until),
    voice: { semitones: -2.4 * k ** 1.3, tempo: 1 - 0.13 * k ** 1.2, grit: Math.max(0, (k - 0.25) / 0.75) },
  };
}

/** ffmpeg filters that make a clean studio voice sound like it has been awake for that long. */
export function filters({ semitones, tempo, grit }, rate = 24000) {
  const p = 2 ** (semitones / 12), f = [`aresample=${rate}`, `asetrate=${Math.round(rate * p)}`, `aresample=${rate}`, `atempo=${(tempo / p).toFixed(4)}`];
  if (grit > 0)
    f.push(`highpass=f=${Math.round(70 + 60 * grit)}`, `lowpass=f=${Math.round(11000 - 4200 * grit)}`, `vibrato=f=6.2:d=${(0.05 * grit).toFixed(3)}`, `asoftclip=type=tanh:threshold=${(1 - 0.45 * grit).toFixed(3)}`);
  return f.join(",");
}
