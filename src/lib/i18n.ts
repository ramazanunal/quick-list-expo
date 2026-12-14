import { useSyncExternalStore } from "react";

import { de } from "@/i18n/de";
import { en, type Strings } from "@/i18n/en";
import { es } from "@/i18n/es";
import { fr } from "@/i18n/fr";
import { hi } from "@/i18n/hi";
import { id } from "@/i18n/id";
import { it } from "@/i18n/it";
import { ja } from "@/i18n/ja";
import { ko } from "@/i18n/ko";
import { pl } from "@/i18n/pl";
import { pt } from "@/i18n/pt";
import { ru } from "@/i18n/ru";
import { tr } from "@/i18n/tr";
import { zh } from "@/i18n/zh";
import { deviceLanguageCode } from "@/lib/device-locale";

const STRINGS = { en, tr, es, fr, de, pt, it, ru, pl, id, ja, ko, zh, hi };

export type Language = keyof typeof STRINGS;

/** Settings value: "system" follows the phone's language. */
export type LanguageSetting = "system" | Language;

/** Languages the app is translated into, each named in its own language. */
export const LANGUAGES: { value: Language; name: string }[] = [
  { value: "en", name: "English" },
  { value: "de", name: "Deutsch" },
  { value: "es", name: "Español" },
  { value: "fr", name: "Français" },
  { value: "id", name: "Bahasa Indonesia" },
  { value: "it", name: "Italiano" },
  { value: "pl", name: "Polski" },
  { value: "pt", name: "Português" },
  { value: "tr", name: "Türkçe" },
  { value: "ru", name: "Русский" },
  { value: "hi", name: "हिन्दी" },
  { value: "ja", name: "日本語" },
  { value: "ko", name: "한국어" },
  { value: "zh", name: "中文 (简体)" },
];

function isLanguage(code: string | null): code is Language {
  return !!code && code in STRINGS;
}

/** The phone's language if the app has it, otherwise English. */
export function deviceLanguage(): Language {
  const code = deviceLanguageCode()?.toLowerCase() ?? null;
  return isLanguage(code) ? code : "en";
}

export function resolveLanguage(setting: LanguageSetting): Language {
  return setting === "system" ? deviceLanguage() : setting;
}

// The current language lives outside React too, so code like reminder
// scheduling can word notifications in it.
let current: Language = deviceLanguage();
const listeners = new Set<() => void>();

export function setLanguage(setting: LanguageSetting) {
  const next = resolveLanguage(setting);
  if (next === current) return;
  current = next;
  listeners.forEach((listener) => listener());
}

export function getLanguage() {
  return current;
}

/** Strings in the current language, for code outside components. */
export function getStrings(): Strings {
  return STRINGS[current];
}

export function stringsFor(language: Language): Strings {
  return STRINGS[language];
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useLanguage(): Language {
  return useSyncExternalStore(subscribe, getLanguage, getLanguage);
}

/** Strings in the app's language; re-renders when it changes. */
export function useStrings(): Strings {
  return STRINGS[useLanguage()];
}

/** "Every day" -> "every day", for use inside a sentence. */
export function lowerFirst(text: string) {
  return text.charAt(0).toLocaleLowerCase() + text.slice(1);
}

export type { Strings };
