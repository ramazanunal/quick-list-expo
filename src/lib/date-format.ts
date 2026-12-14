import { useMemo } from "react";

import { useDeviceDateSettings } from "@/lib/device-locale";
import { stringsFor, useLanguage, type Language } from "@/lib/i18n";
import {
  useSettings,
  type DateFormatSetting,
  type TimeFormatSetting,
} from "@/lib/settings-provider";

const DAY_MS = 24 * 60 * 60 * 1000;

/** Last resort when the engine rejects a locale. */
const FALLBACK = "en";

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
function regionalLocale(region: string | null, language: Language) {
  if (!region) return language;
  const tag = `${language}-${region}`;
  if (isUsable(tag) && knowsRegion(tag, region)) return tag;
  return regionMainLocale(region) ?? language;
}

function makeFormat(tag: string, options: Intl.DateTimeFormatOptions) {
  try {
    // Uses the phone's local time zone, the same one "today" is based on.
    return new Intl.DateTimeFormat(tag, options);
  } catch {
    return new Intl.DateTimeFormat(FALLBACK, options);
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
  /** Language for month and weekday names. */
  language: Language;
};

export function createDateFormatter({
  region,
  deviceUses24h,
  dateFormat,
  timeFormat,
  language,
}: FormatterInput): DateFormatter {
  const regional = regionalLocale(region, language);
  const words = stringsFor(language).dates;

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
  const clock = makeFormat(language, {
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

  // Long date in words, ordered like the numeric format:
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
  const monthName = makeFormat(language, { month: "long" });
  // Other languages have their own word order ("20. November 2026",
  // "2026年11月20日"), which Intl knows.
  const wordDate = makeFormat(language, {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  const longDate = (ms: number) => {
    if (language !== "en") return wordDate.format(ms);
    const d = new Date(ms);
    const month = monthName.format(d);
    return monthFirst
      ? `${month} ${d.getDate()}, ${d.getFullYear()}`
      : `${d.getDate()} ${month} ${d.getFullYear()}`;
  };

  const shortWeekday = makeFormat(language, { weekday: "short" });
  const narrowWeekday = makeFormat(language, { weekday: "narrow" });
  const monthYear = makeFormat(language, { month: "long", year: "numeric" });
  const longWeekday = makeFormat(language, { weekday: "long" });
  const daysAgo = (ms: number) =>
    Math.round((startOfDay(Date.now()) - startOfDay(ms)) / DAY_MS);

  return {
    time: (ms) => clock.format(ms),
    shortDate,
    listTimestamp: (ms) => {
      const days = daysAgo(ms);
      if (days <= 0) return clock.format(ms);
      if (days === 1) return words.yesterday;
      if (days < 7) return shortWeekday.format(ms);
      return shortDate(ms);
    },
    dayLabel: (ms) => {
      const days = daysAgo(ms);
      if (days <= 0) return words.today;
      if (days === 1) return words.yesterday;
      if (days < 7) return longWeekday.format(ms);
      return longDate(ms);
    },
    eventDay: (ms) => {
      const days = daysAgo(ms);
      if (days === 0) return words.today;
      if (days === 1) return words.yesterday;
      if (days === -1) return words.tomorrow;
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
 * Dates in the app's language, in the user's chosen format (Settings), or
 * in their region's format when set to Automatic.
 */
export function useDateFormatter(): DateFormatter {
  const { region, uses24h: deviceUses24h } = useDeviceDateSettings();
  const { settings } = useSettings();
  const language = useLanguage();

  const { dateFormat, timeFormat } = settings;

  return useMemo(
    () =>
      createDateFormatter({
        region,
        deviceUses24h,
        dateFormat,
        timeFormat,
        language,
      }),
    [region, deviceUses24h, dateFormat, timeFormat, language],
  );
}
