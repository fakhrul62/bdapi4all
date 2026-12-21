/** Bangladesh Standard Time is UTC+6 all year (no daylight saving). */
const DHAKA_OFFSET_MS = 6 * 60 * 60 * 1000;

/** Today's calendar date in Dhaka as YYYY-MM-DD. */
export function dhakaDateString(now = new Date()) {
  return new Date(now.getTime() + DHAKA_OFFSET_MS).toISOString().slice(0, 10);
}

export function dhakaYear(now = new Date()) {
  return Number(dhakaDateString(now).slice(0, 4));
}

/** Midnight UTC of today's Dhaka date: matches how calendar dates are stored. */
export function dhakaTodayUtcMidnight(now = new Date()) {
  return new Date(`${dhakaDateString(now)}T00:00:00.000Z`);
}

/** Seconds until the next Dhaka midnight, for cache lifetimes of "today" answers. */
export function secondsUntilDhakaMidnight(now = new Date()) {
  const next = new Date(`${dhakaDateString(now)}T00:00:00.000Z`).getTime() - DHAKA_OFFSET_MS + 86_400_000;
  return Math.max(60, Math.floor((next - now.getTime()) / 1000));
}
