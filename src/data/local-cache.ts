import AsyncStorage from "@react-native-async-storage/async-storage";

/**
 * On-device copy of the user's data, shown right away on launch while
 * Firestore connects. The Firebase JS SDK only caches in memory on React
 * Native, so without this every cold start waits for the network.
 *
 * Bump VERSION when the shape of cached data changes; old entries are then
 * simply ignored.
 */
const VERSION = 1;
const prefix = (uid: string) => `cache:v${VERSION}:${uid}:`;

export const cacheKeys = {
  home: (uid: string) => `${prefix(uid)}home`,
  items: (uid: string, listId: string) => `${prefix(uid)}items:${listId}`,
  settings: (uid: string) => `${prefix(uid)}settings`,
  /** The last signed-in user's settings, for the sign-in screen's theme. */
  lastSettings: `cache:v${VERSION}:last-settings`,
};

export async function readCache<T>(key: string): Promise<T | null> {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export function writeCache(key: string, value: unknown) {
  AsyncStorage.setItem(key, JSON.stringify(value)).catch((error) =>
    console.warn("Failed to write cache", error),
  );
}

export function removeCache(key: string) {
  AsyncStorage.removeItem(key).catch(() => {});
}

/** Removes everything cached for a user (e.g. when deleting the account). */
export async function clearUserCache(uid: string) {
  const keys = await AsyncStorage.getAllKeys();
  const mine = keys.filter((key) => key.startsWith(prefix(uid)));
  if (mine.length > 0) await AsyncStorage.multiRemove(mine);
}
