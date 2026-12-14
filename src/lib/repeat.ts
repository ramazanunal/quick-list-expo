import { getStrings, lowerFirst } from "@/lib/i18n";

export type RepeatUnit = "day" | "week" | "month" | "year";

/** How an event repeats: every `every` days, weeks, months or years. */
export type Repeat = { every: number; unit: RepeatUnit };

/** Quick choices shown in the event dialog (plus "Never" and "Custom…"). */
export const REPEAT_PRESETS: Repeat[] = [
  { every: 1, unit: "day" },
  { every: 2, unit: "day" },
  { every: 1, unit: "week" },
  { every: 1, unit: "month" },
  { every: 1, unit: "year" },
];

export const REPEAT_UNITS: RepeatUnit[] = ["day", "week", "month", "year"];

export function sameRepeat(a: Repeat | undefined, b: Repeat | undefined) {
  return a?.every === b?.every && a?.unit === b?.unit;
}

export function isPreset(repeat: Repeat) {
  return REPEAT_PRESETS.some((preset) => sameRepeat(preset, repeat));
}

/** "Every day", "Every 2 days", "Every week"… (lowercase inside a sentence). */
export function repeatLabel(repeat: Repeat, lower = false) {
  const label = getStrings().repeat.every(repeat.every, repeat.unit);
  return lower ? lowerFirst(label) : label;
}

/**
 * The n-th occurrence after `start` (n = 0 is the start itself). Uses
 * calendar dates, so the time of day survives daylight saving changes, and
 * the 31st of a month falls back to the last day of shorter months.
 */
export function nthOccurrence(start: number, repeat: Repeat, n: number) {
  const date = new Date(start);
  const steps = repeat.every * n;
  if (repeat.unit === "day" || repeat.unit === "week") {
    date.setDate(date.getDate() + steps * (repeat.unit === "week" ? 7 : 1));
    return date.getTime();
  }
  const day = date.getDate();
  date.setDate(1);
  date.setMonth(date.getMonth() + steps * (repeat.unit === "year" ? 12 : 1));
  const lastDay = new Date(date.getFullYear(), date.getMonth() + 1, 0);
  date.setDate(Math.min(day, lastDay.getDate()));
  return date.getTime();
}

/** Occurrence times in [from, to), soonest first, at most `limit`. */
export function occurrences(
  start: number,
  repeat: Repeat | undefined,
  from: number,
  to: number,
  limit = 400,
) {
  if (!repeat) return start >= from && start < to ? [start] : [];

  // Jump close to `from` instead of walking from the start; one step early
  // to be safe around daylight saving and short months.
  let n = 0;
  if (from > start) {
    if (repeat.unit === "day" || repeat.unit === "week") {
      const days = repeat.every * (repeat.unit === "week" ? 7 : 1);
      n = Math.floor((from - start) / (days * 86_400_000)) - 1;
    } else {
      const a = new Date(start);
      const b = new Date(from);
      const months =
        (b.getFullYear() - a.getFullYear()) * 12 + b.getMonth() - a.getMonth();
      n =
        Math.floor(
          months / (repeat.every * (repeat.unit === "year" ? 12 : 1)),
        ) - 1;
    }
    n = Math.max(n, 0);
  }

  const times: number[] = [];
  for (; times.length < limit; n++) {
    const time = nthOccurrence(start, repeat, n);
    if (time >= to) break;
    if (time >= from) times.push(time);
  }
  return times;
}

/** The first occurrence after `after`, or undefined if there is none. */
export function nextOccurrence(
  start: number,
  repeat: Repeat | undefined,
  after: number,
) {
  return occurrences(start, repeat, after + 1, Infinity, 1)[0];
}
