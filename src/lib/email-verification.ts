import {
  EmailAuthProvider,
  reauthenticateWithCredential,
  reload,
  sendEmailVerification,
  verifyBeforeUpdateEmail,
  type User,
} from "firebase/auth";

import { auth } from "@/lib/firebase-auth";
import { getLanguage } from "@/lib/i18n";

/** Wait between emails; Firebase also refuses when asked too often. */
export const RESEND_WAIT = 60_000;

/** The last link sent since the app started, to word the verify dialog. */
export type SentLink = {
  uid: string;
  email: string;
  at: number;
  /** The link also changes the account's email to `email`. */
  changesEmail: boolean;
};
let lastSent: SentLink | null = null;

export function getLastSent() {
  return lastSent?.uid === auth.currentUser?.uid ? lastSent : null;
}

function currentUser() {
  const user = auth.currentUser;
  if (!user?.email) throw new Error("Not signed in with an email");
  return user as User & { email: string };
}

/** Firebase writes its emails in this language. */
function applyEmailLanguage() {
  const language = getLanguage();
  auth.languageCode =
    language === "zh" ? "zh-CN" : language === "pt" ? "pt-BR" : language;
}

/** Emails the signed-in user a link that verifies their address. */
export async function sendVerificationLink() {
  const user = currentUser();
  applyEmailLanguage();
  await sendEmailVerification(user);
  lastSent = {
    uid: user.uid,
    email: user.email,
    at: Date.now(),
    changesEmail: false,
  };
}

/**
 * Emails a link to a new address. Opening it verifies that address and makes
 * it the account's email; Firebase then signs the user out everywhere.
 */
export async function sendEmailChangeLink(newEmail: string, password: string) {
  const user = currentUser();
  const email = newEmail.trim();
  await reauthenticateWithCredential(
    user,
    EmailAuthProvider.credential(user.email, password),
  );
  applyEmailLanguage();
  await verifyBeforeUpdateEmail(user, email);
  lastSent = { uid: user.uid, email, at: Date.now(), changesEmail: true };
}

/** Asks Firebase whether the address has been verified by now. */
export async function checkEmailVerified() {
  const user = auth.currentUser;
  if (!user) return false;
  if (!user.emailVerified) await reload(user);
  return user.emailVerified;
}

/**
 * A sign-in token for uploading. The file server reads "email verified" from
 * the token, and an older token may not say so yet: get a new one then.
 */
export async function verifiedIdToken(user: User) {
  const { token, claims } = await user.getIdTokenResult();
  return user.emailVerified && !claims.email_verified
    ? user.getIdToken(true)
    : token;
}
