// Reads the numbers in an English sentence, in digits and in words, so that code can check them.
const ONE = "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split(" ");
const TEN = { twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
const ORD = { first: 1, second: 2, third: 3, fifth: 5, eighth: 8, ninth: 9, twelfth: 12 };
const word = (w) => {
  if (ONE.includes(w)) return ONE.indexOf(w); if (TEN[w]) return TEN[w]; if (ORD[w]) return ORD[w];
  if (/ieth$/.test(w)) return TEN[w.replace(/ieth$/, "y")] ?? null;
  if (/th$/.test(w)) { const b = ONE.indexOf(w.slice(0, -2)); return b > 0 ? b : null; }
  return null;
};
/** Words such as "one of you" or "a second" are not counts, so one and second alone are skipped. */
export function numbers(text) {
  const out = []; let s = text.toLowerCase().replace(/[’']/g, "'");
  s = s.replace(/\d{1,2}:\d{2}/g, " "); // clock faces are checked by the caller's own rule
  const BIG = { hundred: 100, thousand: 1e3, million: 1e6, billion: 1e9 };
  s = s.replace(/(\d+(?:,\d{3})*(?:\.\d+)?)(?:st|nd|rd|th)?(?:\s+(hundred|thousand|million|billion)s?\b)?/g, (_, d, big) => { out.push(+d.replace(/,/g, "") * (BIG[big] ?? 1)); return " | "; });
  let sum = null, group = 0, alone = 0, start = "";
  const end = () => { if (sum !== null) { const v = sum + group; if (!(alone === 1 && (start === "one" || start === "second" || start === "first"))) out.push(v); } sum = null; group = 0; alone = 0; };
  for (const w of s.split(/[^a-z|']+/)) {
    const v = word(w);
    if (v !== null) { if (sum === null) { sum = 0; start = w; } else if (sum === 0 && alone === 1 && group >= 16 && group <= 20 && v >= 10) group *= 100; /* eighteen eighty-three is a year */ else if (group % 100 !== 0 && !(group % 10 === 0 && v < 10)) { end(); sum = 0; start = w; } group += v; alone++; }
    else if (w === "hundred" && sum !== null) { group = (group || 1) * 100; alone++; }
    else if (w === "thousand" && sum !== null) { sum += (group || 1) * 1000; group = 0; alone++; }
    else if ((w === "million" || w === "billion") && sum !== null) { sum = (sum + (group || 1)) * (w === "million" ? 1e6 : 1e9); group = 0; alone++; }
    else if (w === "and" && sum !== null && group % 100 === 0 && sum + group >= 100) continue;
    else end();
  }
  end(); return out;
}
