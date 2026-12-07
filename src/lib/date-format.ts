import { useMemo } from "react";

import { useDeviceDateSettings } from "@/lib/device-locale";
import {
  useSettings,
  type DateFormatSetting,
  type TimeFormatSetting,
} from "@/lib/settings-provider";

const DAY_MS = 24 * 60 * 60 * 1000;

/** The app's language: dates always use English words. */
const LANGUAGE = "en";

export function startOfDay(ms: number) {
  const date = new Date(ms);
  date.setHours(0, 0, 0, 0);
  return date.getTime();
}

// ---- Regional ("Automatic") format ------------------------------------------

function isUsable(tag: string) {
  try {
    // Throws for tags the JS engine doesn't accept.
    return Intl.DateTimeFormat.supportedLocalesOf(tag).length > 0;
  } catch {
    return false;
  }
}

/** True if the engine has date rules for this exact language + region. */
function knowsRegion(tag: string, region: string) {
  try {
    const resolved = new Intl.DateTimeFormat(tag).resolvedOptions().locale;
    return resolved.toUpperCase().endsWith(`-${region.toUpperCase()}`);
  } catch {
    return false;
  }
}

/** The main language of a region, e.g. "TR" -> "tr-TR", if the engine knows. */
function regionMainLocale(region: string) {
  try {
    const language = new Intl.Locale(`und-${region}`).maximize().language;
    const tag = `${language}-${region}`;
    return language !== "und" && isUsable(tag) ? tag : undefined;
  } catch {
    return undefined; // Intl.Locale is not available in every JS engine.
  }
}

/**
 * A locale whose *numeric* date format matches the phone's region: English
 * for that region if the engine knows it (en-GB, en-DE), otherwise the
 * region's main language (Turkey -> tr-TR). Only digits and separators are
 * taken from it, never words.
 */
function regionalLocale(region: string | null) {
  if (!region) return LANGUAGE;
  const english = `${LANGUAGE}-${region}`;
  if (isUsable(english) && knowsRegion(english, region)) return english;
  return regionMainLocale(region) ?? LANGUAGE;
}

function makeFormat(tag: string, options: Intl.DateTimeFormatOptions) {
  try {
    // Uses the phone's local time zone, the same one "today" is based on.
    return new Intl.DateTimeFormat(tag, options);
  } catch {
    return new Intl.DateTimeFormat(LANGUAGE, options);
  }
}

// Region's format, but always Western digits (0-9).
const LATN = { numberingSystem: "latn" } as Intl.DateTimeFormatOptions;

// ---- Fixed formats -----------------------------------------------------------

const pad = (n: number) => String(n).padStart(2, "0");

const FIXED_DATE: Record<
  Exclude<DateFormatSetting, "auto">,
  (d: Date) => string
> = {
  "dd/mm/yyyy": (d) =>
    `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`,
  "mm/dd/yyyy": (d) =>
    `${pad(d.getMonth() + 1)}/${pad(d.getDate())}/${d.getFullYear()}`,
  "dd.mm.yyyy": (d) =>
    `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()}`,
  "yyyy-mm-dd": (d) =>
    `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`,
};

// ---- Public API ----------------------------------------------------------------

export type DateFormatter = {
  /** "14:05" or "2:05 PM". */
  time: (ms: number) => string;
  /** Numbers-only date, e.g. "20.11.2026". */
  shortDate: (ms: number) => string;
  /** Home screen: time today, "Yesterday", weekday this week, else date. */
  listTimestamp: (ms: number) => string;
  /** Date separators in a list: "Today", "Yesterday", weekday, or full date. */
  dayLabel: (ms: number) => string;
  /**
   * Days that may be ahead (events): "Today", "Tomorrow", "Yesterday",
   * a weekday within a week either way, else the full date.
   */
  eventDay: (ms: number) => string;
  /** Full date in words, e.g. "20 November 2026". */
  longDate: (ms: number) => string;
  /** Calendar heading, e.g. "November 2026". */
  monthTitle: (ms: number) => string;
  /** One-letter weekday for calendar columns; 0 = Sunday. */
  weekdayLetter: (day: number) => string;
};

type FormatterInput = {
  region: string | null;
  deviceUses24h: boolean | null;
  dateFormat: DateFormatSetting;
  timeFormat: TimeFormatSetting;
};

export function createDateFormatter({
  region,
  deviceUses24h,
  dateFormat,
  timeFormat,
}: FormatterInput): DateFormatter {
  const regional = regionalLocale(region);

  // Time: the setting wins; "auto" follows the phone's 12/24-hour switch.
  const regionUses12h = () => {
    try {
      return !!new Intl.DateTimeFormat(regional, {
        hour: "numeric",
      }).resolvedOptions().hour12;
    } catch {
      return true;
    }
  };
  const hour12 =
    timeFormat === "12h"
      ? true
      : timeFormat === "24h"
        ? false
        : deviceUses24h !== null
          ? !deviceUses24h
          : regionUses12h();
  // English locale so 12-hour time always says AM/PM, never a local word.
  const clock = makeFormat(LANGUAGE, {
    ...LATN,
    hour: "numeric",
    minute: "2-digit",
    hour12,
  });

  // Numeric date: fixed pattern, or the region's own format.
  const regionalShort = makeFormat(regional, {
    ...LATN,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
  const shortDate = (ms: number) =>
    dateFormat === "auto"
      ? regionalShort.format(ms)
      : FIXED_DATE[dateFormat](new Date(ms));

  // Long date in English words, ordered like the numeric format:
  // "November 20, 2026" when month comes first, otherwise "20 November 2026".
  const monthFirst =
    dateFormat === "auto"
      ? (() => {
          try {
            const types = regionalShort
              .formatToParts(new Date(2026, 10, 20))
              .map((part) => part.type);
            return types.indexOf("month") < types.indexOf("day");
          } catch {
            return false;
          }
        })()
      : dateFormat === "mm/dd/yyyy";
  const englishMonth = makeFormat(LANGUAGE, { month: "long" });
  const longDate = (ms: number) => {
    const d = new Date(ms);
    const month = englishMonth.format(d);
    return monthFirst
      ? `${month} ${d.getDate()}, ${d.getFullYear()}`
      : `${d.getDate()} ${month} ${d.getFullYear()}`;
  };

  const shortWeekday = makeFormat(LANGUAGE, { weekday: "short" });
  const narrowWeekday = makeFormat(LANGUAGE, { weekday: "narrow" });
  const monthYear = makeFormat(LANGUAGE, { month: "long", year: "numeric" });
  const longWeekday = makeFormat(LANGUAGE, { weekday: "long" });
  const daysAgo = (ms: number) =>
    Math.round((startOfDay(Date.now()) - startOfDay(ms)) / DAY_MS);

  return {
    time: (ms) => clock.format(ms),
    shortDate,
    listTimestamp: (ms) => {
      const days = daysAgo(ms);
      if (days <= 0) return clock.format(ms);
      if (days === 1) return "Yesterday";
      if (days < 7) return shortWeekday.format(ms);
      return shortDate(ms);
    },
    dayLabel: (ms) => {
      const days = daysAgo(ms);
      if (days <= 0) return "Today";
      if (days === 1) return "Yesterday";
      if (days < 7) return longWeekday.format(ms);
      return longDate(ms);
    },
    eventDay: (ms) => {
      const days = daysAgo(ms);
      if (days === 0) return "Today";
      if (days === 1) return "Yesterday";
      if (days === -1) return "Tomorrow";
      if (Math.abs(days) < 7) return longWeekday.format(ms);
      return longDate(ms);
    },
    longDate,
    monthTitle: (ms) => monthYear.format(ms),
    // 2026-11-01 was a Sunday, so adding `day` gives that weekday.
    weekdayLetter: (day) => narrowWeekday.format(new Date(2026, 10, 1 + day)),
  };
}

/**
 * English dates in the user's chosen format (Settings), or in their region's
 * format when set to Automatic.
 */
export function useDateFormatter(): DateFormatter {
  const { region, uses24h: deviceUses24h } = useDeviceDateSettings();
  const { settings } = useSettings();

  const { dateFormat, timeFormat } = settings;

  return useMemo(
    () =>
      createDateFormatter({ region, deviceUses24h, dateFormat, timeFormat }),
    [region, deviceUses24h, dateFormat, timeFormat],
  );
}
