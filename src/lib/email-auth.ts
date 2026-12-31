import { FirebaseError } from "firebase/app";
import {
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  updateProfile,
} from "firebase/auth";

import { sendVerificationLink } from "@/lib/email-verification";
import { auth } from "@/lib/firebase-auth";
import { getStrings, type Strings } from "@/lib/i18n";

export const MIN_PASSWORD_LENGTH = 8;

/**
 * Rules a new password must meet. Keep them in step with the password policy
 * in Firebase console > Authentication > Settings, which enforces them on the
 * server too.
 */
export const PASSWORD_RULES: {
  label: (t: Strings) => string;
  test: (p: string) => boolean;
}[] = [
  {
    label: (t) => t.password.minLength(MIN_PASSWORD_LENGTH),
    test: (p) => p.length >= MIN_PASSWORD_LENGTH,
  },
  { label: (t) => t.password.uppercase, test: (p) => /\p{Lu}/u.test(p) },
  { label: (t) => t.password.lowercase, test: (p) => /\p{Ll}/u.test(p) },
  { label: (t) => t.password.number, test: (p) => /\d/.test(p) },
  {
    label: (t) => t.password.symbol,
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
  // The account exists either way; the verify dialog can send it again.
  await sendVerificationLink().catch((error) =>
    console.warn("Couldn't send the verification email", error),
  );
}

export async function resetPassword(email: string) {
  await sendPasswordResetEmail(auth, email.trim());
}

/** A message for the user explaining why an email auth call failed. */
export function emailAuthErrorMessage(error: unknown) {
  const t = getStrings();
  const e = t.authErrors;
  if (!(error instanceof FirebaseError)) {
    return error instanceof Error ? error.message : t.common.tryAgain;
  }
  switch (error.code) {
    case "auth/invalid-email":
      return e.invalidEmail;
    case "auth/missing-password":
      return e.missingPassword;
    case "auth/invalid-credential":
    case "auth/wrong-password":
    case "auth/user-not-found":
      return e.wrongPassword;
    case "auth/email-already-in-use":
      return e.emailInUse;
    case "auth/weak-password":
    case "auth/password-does-not-meet-requirements":
      return e.weakPassword;
    case "auth/too-many-requests":
      return e.tooManyRequests;
    case "auth/network-request-failed":
      return e.network;
    case "auth/requires-recent-login":
      return e.recentLogin;
    case "auth/user-mismatch":
      return e.userMismatch;
    case "auth/operation-not-allowed":
      return e.notAllowed;
    default:
      return error.message;
  }
}
