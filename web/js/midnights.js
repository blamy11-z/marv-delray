// The 38 moments when 2027 begins somewhere, counted from the IANA time zone database.
// One list for the page and for the agent: number, city, zone, moment in UTC.
export const NIGHT = [
  [1, "Kiritimati", "Pacific/Kiritimati", "2026-12-31T10:00Z"],
  [2, "Chatham Islands", "Pacific/Chatham", "2026-12-31T10:15Z"],
  [3, "Auckland", "Pacific/Auckland", "2026-12-31T11:00Z"],
  [4, "Suva", "Pacific/Fiji", "2026-12-31T12:00Z"],
  [5, "Sydney", "Australia/Sydney", "2026-12-31T13:00Z"],
  [6, "Adelaide", "Australia/Adelaide", "2026-12-31T13:30Z"],
  [7, "Brisbane", "Australia/Brisbane", "2026-12-31T14:00Z"],
  [8, "Darwin", "Australia/Darwin", "2026-12-31T14:30Z"],
  [9, "Tokyo", "Asia/Tokyo", "2026-12-31T15:00Z"],
  [10, "Eucla", "Australia/Eucla", "2026-12-31T15:15Z"],
  [11, "Manila", "Asia/Manila", "2026-12-31T16:00Z"],
  [12, "Bangkok", "Asia/Bangkok", "2026-12-31T17:00Z"],
  [13, "Yangon", "Asia/Yangon", "2026-12-31T17:30Z"],
  [14, "Dhaka", "Asia/Dhaka", "2026-12-31T18:00Z"],
  [15, "Kathmandu", "Asia/Kathmandu", "2026-12-31T18:15Z"],
  [16, "Mumbai", "Asia/Kolkata", "2026-12-31T18:30Z"],
  [17, "Karachi", "Asia/Karachi", "2026-12-31T19:00Z"],
  [18, "Kabul", "Asia/Kabul", "2026-12-31T19:30Z"],
  [19, "Dubai", "Asia/Dubai", "2026-12-31T20:00Z"],
  [20, "Tehran", "Asia/Tehran", "2026-12-31T20:30Z"],
  [21, "Nairobi", "Africa/Nairobi", "2026-12-31T21:00Z"],
  [22, "Cairo", "Africa/Cairo", "2026-12-31T22:00Z"],
  [23, "Paris", "Europe/Paris", "2026-12-31T23:00Z"],
  [24, "London", "Europe/London", "2027-01-01T00:00Z"],
  [25, "Azores", "Atlantic/Azores", "2027-01-01T01:00Z"],
  [26, "Nuuk", "America/Nuuk", "2027-01-01T02:00Z"],
  [27, "Rio de Janeiro", "America/Sao_Paulo", "2027-01-01T03:00Z"],
  [28, "St. John's", "America/St_Johns", "2027-01-01T03:30Z"],
  [29, "Halifax", "America/Halifax", "2027-01-01T04:00Z"],
  [30, "New York", "America/New_York", "2027-01-01T05:00Z"],
  [31, "Chicago", "America/Chicago", "2027-01-01T06:00Z"],
  [32, "Denver", "America/Denver", "2027-01-01T07:00Z"],
  [33, "Los Angeles", "America/Los_Angeles", "2027-01-01T08:00Z"],
  [34, "Anchorage", "America/Anchorage", "2027-01-01T09:00Z"],
  [35, "Marquesas", "Pacific/Marquesas", "2027-01-01T09:30Z"],
  [36, "Honolulu", "Pacific/Honolulu", "2027-01-01T10:00Z"],
  [37, "Pago Pago", "Pacific/Pago_Pago", "2027-01-01T11:00Z"],
  [38, "Baker Island", "Etc/GMT+12", "2027-01-01T12:00Z"],
].map(([n, city, zone, utc]) => ({ n, city, zone, utc, at: Date.parse(utc) }));

export const START = NIGHT[0].at;
export const END = NIGHT.at(-1).at;
export const HOURS = (END - START) / 3_600_000;
export const SEQUINS = 3800;
export const EVERY = (END - START) / SEQUINS; // one sequin falls every 24.6 seconds
for (const m of NIGHT) m.h = (m.at - START) / 3_600_000;

const formats = new Map();
const wall = (zone, t) => {
  if (!formats.has(zone)) formats.set(zone, new Intl.DateTimeFormat("en-US", { timeZone: zone, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric" }));
  const p = Object.fromEntries(formats.get(zone).formatToParts(t).map((x) => [x.type, +x.value]));
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
};
/** The moment 2027 begins in any IANA zone, found from the zone's own rules. */
export function newYearIn(zone) {
  const want = Date.UTC(2027, 0, 1);
  let t = want;
  for (let i = 0; i < 3; i++) t += want - wall(zone, t);
  return t;
}
const known = new Map(NIGHT.map((m) => [m.zone, m]));
/** Which of the 38 midnights belongs to a zone; null when there is no such zone. */
export function midnightOf(zone) {
  if (!known.has(zone)) {
    let t = null;
    try { t = newYearIn(zone); } catch {}
    known.set(zone, NIGHT.find((m) => m.at === t) ?? null);
  }
  return known.get(zone);
}
/** How many midnights have happened by hour h of the night. */
export const passed = (h) => NIGHT.filter((m) => m.h <= h + 1e-6).length;
