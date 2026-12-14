import { useSyncExternalStore } from "react";
import { Dimensions, Platform } from "react-native";

/** Window width from which the web app shows lists and the open page side by side. */
export const WIDE_MIN_WIDTH = 900;

function subscribe(onChange: () => void) {
  const subscription = Dimensions.addEventListener("change", onChange);
  return () => subscription.remove();
}

const isWide = () => Dimensions.get("window").width >= WIDE_MIN_WIDTH;

/**
 * True on the web when the window is wide enough for the two-pane layout,
 * like WhatsApp Web. Always false on phones. The server render (and the
 * hydration that follows it) uses the narrow layout, then switches.
 */
export function useWideLayout() {
  return useSyncExternalStore(
    subscribe,
    Platform.OS === "web" ? isWide : () => false,
    () => false,
  );
}
