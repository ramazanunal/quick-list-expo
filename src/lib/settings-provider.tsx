import { doc, onSnapshot, setDoc } from "firebase/firestore";
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import { useAuth } from "@/lib/auth-provider";
import * as SplashScreen from "expo-splash-screen";

import { cacheKeys, readCache, writeCache } from "@/data/local-cache";
import { db } from "@/lib/firebase";
import type { CustomStyle, FontSizeSetting } from "@/constants/app-styles";
import { resolveLanguage, setLanguage, type LanguageSetting } from "@/lib/i18n";
import { setReminderPrefs } from "@/lib/reminders";
import { Appearance } from "react-native";

export type DateFormatSetting =
  "auto" | "dd/mm/yyyy" | "mm/dd/yyyy" | "dd.mm.yyyy" | "yyyy-mm-dd";

export type TimeFormatSetting = "auto" | "12h" | "24h";

export type ThemeSetting = "system" | "light" | "dark";

export type Settings = {
  /** App language; "system" follows the phone. */
  language: LanguageSetting;
  dateFormat: DateFormatSetting;
  timeFormat: TimeFormatSetting;
  theme: ThemeSetting;
  /** App-wide color style: an APP_STYLES or customStyles id. */
  chatStyle: string;
  /** Styles the user made. */
  customStyles: CustomStyle[];
  /** Style colors the whole app (true) or only the inside of lists. */
  styleAppWide: boolean;
  /** Size of content text: items, lists and events. */
  fontSize: FontSizeSetting;
  /** The user's own colors on top of the style; null uses the style's. */
  wallpaperColor: string | null;
  bubbleColor: string | null;
  bubbleTextColor: string | null;
  /** Event reminder notifications (Settings → Notifications). */
  remindersEnabled: boolean;
  notifySound: boolean;
  notifyVibrate: boolean;
  /** Full-page alert instead of a banner. */
  notifyFullScreen: boolean;
  snoozeMinutes: number;
};

const DEFAULTS: Settings = {
  language: "system",
  dateFormat: "auto",
  timeFormat: "auto",
  theme: "system",
  chatStyle: "classic",
  customStyles: [],
  styleAppWide: true,
  fontSize: "medium",
  wallpaperColor: null,
  bubbleColor: null,
  bubbleTextColor: null,
  remindersEnabled: true,
  notifySound: true,
  notifyVibrate: true,
  notifyFullScreen: false,
  snoozeMinutes: 10,
};

type SettingsStore = {
  settings: Settings;
  updateSettings: (changes: Partial<Settings>) => void;
};

const SettingsContext = createContext<SettingsStore>({
  settings: DEFAULTS,
  updateSettings: () => {},
});

/**
 * App settings, saved on the user's Firestore document (users/{uid}) so they
 * follow the user to every device.
 */
export function SettingsProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const uid = user?.uid;
  const [settings, setSettings] = useState<Settings>(DEFAULTS);
  // False until settings saved on this device are read, so the app doesn't
  // flash the default theme before the user's own.
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let live = false;
    readCache<Partial<Settings>>(
      uid ? cacheKeys.settings(uid) : cacheKeys.lastSettings,
    ).then((cached) => {
      if (cached && !live) setSettings({ ...DEFAULTS, ...cached });
      setReady(true);
    });
    if (!uid) return;

    // Firestore has the latest (e.g. changed on another phone).
    return onSnapshot(
      doc(db, "users", uid),
      (snap) => {
        live = true;
        const next = { ...DEFAULTS, ...snap.data()?.settings };
        setSettings(next);
        saveLocally(uid, next);
        setReady(true);
      },
      (error) => console.warn("Failed to load settings", error),
    );
  }, [uid]);

  // Keep the splash screen up until the theme is known (with a safety net).
  useEffect(() => {
    const timer = setTimeout(() => SplashScreen.hide(), 1500);
    return () => clearTimeout(timer);
  }, []);

  // Light/dark override for the whole app; "system" follows the phone.
  // react-native-web has no override, so the browser's setting always wins.
  useEffect(() => {
    if (typeof Appearance.setColorScheme !== "function") return;
    Appearance.setColorScheme(
      settings.theme === "system" ? "unspecified" : settings.theme,
    );
  }, [settings.theme]);

  // Before the splash screen hides, so the first screen is in the right
  // language.
  useEffect(() => {
    setLanguage(settings.language);
  }, [settings.language]);

  // After the effects above, so the right light/dark mode shows first.
  useEffect(() => {
    if (ready) SplashScreen.hide();
  }, [ready]);

  // Reminders are scheduled outside React; keep their settings in step.
  useEffect(() => {
    setReminderPrefs({
      enabled: settings.remindersEnabled,
      sound: settings.notifySound,
      vibrate: settings.notifyVibrate,
      fullScreen: settings.notifyFullScreen,
      language: resolveLanguage(settings.language),
    });
  }, [
    settings.language,
    settings.remindersEnabled,
    settings.notifySound,
    settings.notifyVibrate,
    settings.notifyFullScreen,
  ]);

  const store = useMemo<SettingsStore>(
    () => ({
      settings,
      updateSettings: (changes) => {
        // Show the change right away; Firestore syncs it in the background.
        setSettings((current) => {
          const next = { ...current, ...changes };
          if (uid) saveLocally(uid, next);
          return next;
        });
        if (!uid) return;
        setDoc(
          doc(db, "users", uid),
          { settings: changes },
          { merge: true },
        ).catch((error) => console.warn("Failed to save settings", error));
      },
    }),
    [settings, uid],
  );

  return (
    <SettingsContext.Provider value={store}>
      {children}
    </SettingsContext.Provider>
  );
}

/** On this device, so the next launch starts with the right theme. */
function saveLocally(uid: string, settings: Settings) {
  writeCache(cacheKeys.settings(uid), settings);
  writeCache(cacheKeys.lastSettings, settings);
}

export function useSettings() {
  return useContext(SettingsContext);
}
