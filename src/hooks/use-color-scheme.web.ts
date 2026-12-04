import { useSyncExternalStore } from "react";
import { useColorScheme as useRNColorScheme } from "react-native";

const subscribe = () => () => {};

/**
 * To support static rendering, this value needs to be re-calculated on the
 * client side for web: the server render (and hydration) always uses "light",
 * then the client switches to the real color scheme.
 */
export function useColorScheme() {
  const hasHydrated = useSyncExternalStore(
    subscribe,
    () => true, // On the client.
    () => false, // During server rendering and hydration.
  );
  const colorScheme = useRNColorScheme();

  return hasHydrated ? colorScheme : "light";
}
