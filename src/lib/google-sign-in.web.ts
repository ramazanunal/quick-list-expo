import { FirebaseError } from "firebase/app";
import {
  GoogleAuthProvider,
  signInWithPopup,
  signOut as firebaseSignOut,
} from "firebase/auth";

import { auth } from "@/lib/firebase-auth";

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

export async function signOut() {
  await firebaseSignOut(auth);
}
