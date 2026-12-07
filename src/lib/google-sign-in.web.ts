import { FirebaseError } from "firebase/app";
import {
  GoogleAuthProvider,
  reauthenticateWithPopup,
  signInWithPopup,
  signOut as firebaseSignOut,
} from "firebase/auth";

import { auth } from "@/lib/firebase-auth";
import { cancelAllReminders } from "@/lib/reminders";

/** Resolves false if the user closed the popup. */
export async function signInWithGoogle(): Promise<boolean> {
  try {
    await signInWithPopup(auth, new GoogleAuthProvider());
    return true;
  } catch (error) {
    if (
      error instanceof FirebaseError &&
      (error.code === "auth/popup-closed-by-user" ||
        error.code === "auth/cancelled-popup-request")
    ) {
      return false;
    }
    throw error;
  }
}

/**
 * Asks the user to pick their Google account again, to confirm it's them
 * before a sensitive change. Resolves false if they closed the popup.
 */
export async function reauthenticateWithGoogle(): Promise<boolean> {
  const user = auth.currentUser;
  if (!user) throw new Error("Not signed in");
  try {
    await reauthenticateWithPopup(user, new GoogleAuthProvider());
    return true;
  } catch (error) {
    if (
      error instanceof FirebaseError &&
      (error.code === "auth/popup-closed-by-user" ||
        error.code === "auth/cancelled-popup-request")
    ) {
      return false;
    }
    throw error;
  }
}

export async function signOut() {
  // This device stops reminding about the signed-out account's events.
  await cancelAllReminders().catch(() => {});
  await firebaseSignOut(auth);
}
