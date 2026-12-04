import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  getAuth,
  getReactNativePersistence,
  initializeAuth,
  type Auth,
} from "firebase/auth";

import { app } from "@/lib/firebase";

function createAuth(): Auth {
  try {
    // Keep the user signed in between app launches.
    return initializeAuth(app, {
      persistence: getReactNativePersistence(AsyncStorage),
    });
  } catch {
    // Already initialized (e.g. after Fast Refresh).
    return getAuth(app);
  }
}

export const auth = createAuth();
