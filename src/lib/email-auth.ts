import { FirebaseError } from "firebase/app";
import {
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  updateProfile,
} from "firebase/auth";

import { auth } from "@/lib/firebase-auth";

export const MIN_PASSWORD_LENGTH = 8;

/**
 * Rules a new password must meet. Keep them in step with the password policy
 * in Firebase console > Authentication > Settings, which enforces them on the
 * server too.
 */
export const PASSWORD_RULES: { label: string; test: (p: string) => boolean }[] =
  [
    {
      label: `At least ${MIN_PASSWORD_LENGTH} characters`,
      test: (p) => p.length >= MIN_PASSWORD_LENGTH,
    },
    { label: "An uppercase letter", test: (p) => /\p{Lu}/u.test(p) },
    { label: "A lowercase letter", test: (p) => /\p{Ll}/u.test(p) },
    { label: "A number", test: (p) => /\d/.test(p) },
    {
      label: "A symbol, like ! @ # ?",
      test: (p) => /[^\p{L}\p{N}\s]/u.test(p),
    },
  ];

export const isStrongPassword = (password: string) =>
  PASSWORD_RULES.every((rule) => rule.test(password));

export async function signInWithEmail(email: string, password: string) {
  await signInWithEmailAndPassword(auth, email.trim(), password);
}

export async function signUpWithEmail(
  name: string,
  email: string,
  password: string,
) {
  const { user } = await createUserWithEmailAndPassword(
    auth,
    email.trim(),
    password,
  );
  const displayName = name.trim();
  if (displayName) await updateProfile(user, { displayName });
}

export async function resetPassword(email: string) {
  await sendPasswordResetEmail(auth, email.trim());
}

/** A message for the user explaining why an email auth call failed. */
export function emailAuthErrorMessage(error: unknown) {
  if (!(error instanceof FirebaseError)) {
    return error instanceof Error ? error.message : "Please try again.";
  }
  switch (error.code) {
    case "auth/invalid-email":
      return "That email address doesn't look right.";
    case "auth/missing-password":
      return "Enter your password.";
    case "auth/invalid-credential":
    case "auth/wrong-password":
    case "auth/user-not-found":
      return "Wrong email or password.";
    case "auth/email-already-in-use":
      return "An account with this email already exists. Sign in instead.";
    case "auth/weak-password":
    case "auth/password-does-not-meet-requirements":
      return "Choose a stronger password that meets every requirement listed.";
    case "auth/too-many-requests":
      return "Too many attempts. Wait a moment and try again.";
    case "auth/network-request-failed":
      return "No connection. Check your internet and try again.";
    case "auth/requires-recent-login":
      return "For your security, confirm it's you and try again.";
    case "auth/user-mismatch":
      return "That's a different account from the one you're signed in with.";
    case "auth/operation-not-allowed":
      return "Email sign-in isn't enabled for this app yet.";
    default:
      return error.message;
  }
}
