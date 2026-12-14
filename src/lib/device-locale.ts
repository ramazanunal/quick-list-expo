import { requireOptionalNativeModule } from "expo";
import { Platform } from "react-native";

type Localization = typeof import("expo-localization");

export type DeviceDateSettings = {
  /** Region code from the phone's settings, e.g. "TR". */
  region: string | null;
  /** The phone's 12/24-hour switch, or null if unknown. */
  uses24h: boolean | null;
  /** First day of the week: 0 = Sunday … 6 = Saturday, like Date.getDay(). */
  firstWeekday: number;
};

/**
 * expo-localization needs native code. A development build made before it
 * was added doesn't have it, and importing it there crashes the app, so load
 * it only when the native module exists.
 */
const localization: Localization | null =
  Platform.OS === "web" || requireOptionalNativeModule("ExpoLocalization")
    ? // eslint-disable-next-line @typescript-eslint/no-require-imports
      (require("expo-localization") as Localization)
    : null;

/** Best guess without expo-localization: the JS engine's default locale. */
function fallbackSettings(): DeviceDateSettings {
  try {
    const tag = new Intl.DateTimeFormat().resolvedOptions().locale;
    const region = tag.split("-").find((part) => /^[A-Z]{2}$/.test(part));
    return { region: region ?? null, uses24h: null, firstWeekday: 1 };
  } catch {
    return { region: null, uses24h: null, firstWeekday: 1 };
  }
}

const FALLBACK = fallbackSettings();

if (!localization && __DEV__) {
  console.warn(
    "expo-localization is not in this build: dates use the default locale. " +
      "Make a new development build to follow the phone's region settings.",
  );
}

/** The phone's preferred language, e.g. "tr", or null if unknown. */
export function deviceLanguageCode(): string | null {
  try {
    if (localization) return localization.getLocales()[0]?.languageCode ?? null;
    return new Intl.DateTimeFormat().resolvedOptions().locale.split("-")[0];
  } catch {
    return null;
  }
}

/**
 * The phone's region and 12/24-hour setting, updating when they change.
 * Picked once at startup, so the hooks called inside never change order.
 */
export const useDeviceDateSettings: () => DeviceDateSettings = localization
  ? () => {
      const [locale] = localization.useLocales();
      const [calendar] = localization.useCalendars();
      return {
        region: locale.regionCode,
        uses24h: calendar.uses24hourClock,
        // expo-localization counts 1 = Sunday … 7 = Saturday; default Monday.
        firstWeekday: calendar.firstWeekday ? calendar.firstWeekday - 1 : 1,
      };
    }
  : () => FALLBACK;
