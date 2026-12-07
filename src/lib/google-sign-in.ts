import {
  GoogleSignin,
  isErrorWithCode,
  isSuccessResponse,
  statusCodes,
} from "@react-native-google-signin/google-signin";
import {
  GoogleAuthProvider,
  reauthenticateWithCredential,
  signInWithCredential,
  signOut as firebaseSignOut,
} from "firebase/auth";

import { auth } from "@/lib/firebase-auth";
import { cancelAllReminders } from "@/lib/reminders";

GoogleSignin.configure({
  // The "Web client" OAuth ID, needed to get an idToken for Firebase.
  webClientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID,
});

/** Resolves false if the user cancelled. */
export async function signInWithGoogle(): Promise<boolean> {
  try {
    await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
    const response = await GoogleSignin.signIn();
    if (!isSuccessResponse(response)) return false;

    const { idToken } = response.data;
    if (!idToken) {
      throw new Error(
        "Google didn't return an ID token. Check EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID.",
      );
    }

    await signInWithCredential(auth, GoogleAuthProvider.credential(idToken));
    return true;
  } catch (error) {
    if (isErrorWithCode(error)) {
      if (error.code === statusCodes.IN_PROGRESS) return false;
      if (error.code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE) {
        throw new Error(
          "Google Play Services is not available on this device.",
        );
      }
    }
    throw error;
  }
}

/**
 * Asks the user to pick their Google account again, to confirm it's them
 * before a sensitive change. Resolves false if they cancelled.
 */
export async function reauthenticateWithGoogle(): Promise<boolean> {
  const user = auth.currentUser;
  if (!user) throw new Error("Not signed in");
  await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
  const response = await GoogleSignin.signIn();
  if (!isSuccessResponse(response)) return false;
  const { idToken } = response.data;
  if (!idToken) throw new Error("Google didn't return an ID token.");
  await reauthenticateWithCredential(
    user,
    GoogleAuthProvider.credential(idToken),
  );
  return true;
}

export async function signOut() {
  // This device stops reminding about the signed-out account's events.
  await cancelAllReminders().catch(() => {});
  await GoogleSignin.signOut().catch(() => {});
  await firebaseSignOut(auth);
}
