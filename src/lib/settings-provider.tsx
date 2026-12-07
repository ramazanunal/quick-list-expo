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
import { db } from "@/lib/firebase";
import { Appearance } from "react-native";

export type DateFormatSetting =
  "auto" | "dd/mm/yyyy" | "mm/dd/yyyy" | "dd.mm.yyyy" | "yyyy-mm-dd";

export type TimeFormatSetting = "auto" | "12h" | "24h";

export type ThemeSetting = "system" | "light" | "dark";

export type Settings = {
  dateFormat: DateFormatSetting;
  timeFormat: TimeFormatSetting;
  theme: ThemeSetting;
};

const DEFAULTS: Settings = {
  dateFormat: "auto",
  timeFormat: "auto",
  theme: "system",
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

  useEffect(() => {
    if (!uid) return;
    return onSnapshot(
      doc(db, "users", uid),
      (snap) => setSettings({ ...DEFAULTS, ...snap.data()?.settings }),
      (error) => console.warn("Failed to load settings", error),
    );
  }, [uid]);

  // Light/dark override for the whole app; "system" follows the phone.
  // react-native-web has no override, so the browser's setting always wins.
  useEffect(() => {
    if (typeof Appearance.setColorScheme !== "function") return;
    Appearance.setColorScheme(
      settings.theme === "system" ? "unspecified" : settings.theme,
    );
  }, [settings.theme]);

  const store = useMemo<SettingsStore>(
    () => ({
      settings,
      updateSettings: (changes) => {
        // Show the change right away; Firestore syncs it in the background.
        setSettings((current) => ({ ...current, ...changes }));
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

export function useSettings() {
  return useContext(SettingsContext);
}
