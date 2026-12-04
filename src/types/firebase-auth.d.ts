import type { Persistence } from "firebase/auth";

// Metro loads Firebase's React Native build, which exports this, but the
// default TypeScript types for "firebase/auth" don't declare it.
declare module "firebase/auth" {
  export function getReactNativePersistence(storage: {
    setItem(key: string, value: string): Promise<void>;
    getItem(key: string): Promise<string | null>;
    removeItem(key: string): Promise<void>;
  }): Persistence;
}
