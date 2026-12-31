import type { Strings } from "@/lib/i18n";

/**
 * A group's name as shown. The groups every account starts with are saved
 * under their English names (see `initialGroups`) and shown in the app's
 * language. Groups the user named themselves show as typed.
 */
export function groupLabel(name: string, t: Strings) {
  const defaults: Record<string, string> = t.home.defaultGroups;
  return Object.hasOwn(defaults, name) ? defaults[name] : name;
}
