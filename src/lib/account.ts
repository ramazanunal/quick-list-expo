import {
  EmailAuthProvider,
  deleteUser,
  reauthenticateWithCredential,
  updatePassword,
  updateProfile,
} from "firebase/auth";

import { clearUserCache } from "@/data/local-cache";
import { deleteAllUserFiles } from "@/lib/attachments";
import { deleteUserData } from "@/data/lists-store";
import { auth } from "@/lib/firebase-auth";
import { signOut } from "@/lib/google-sign-in";

function currentUser() {
  const user = auth.currentUser;
  if (!user) throw new Error("Not signed in");
  return user;
}

export async function updateDisplayName(name: string) {
  await updateProfile(currentUser(), { displayName: name.trim() || null });
}

/** Confirms it's really the user before a sensitive change. */
export async function reauthenticateWithPassword(password: string) {
  const user = currentUser();
  if (!user.email) throw new Error("This account has no email address.");
  await reauthenticateWithCredential(
    user,
    EmailAuthProvider.credential(user.email, password),
  );
}

export async function changePassword(
  currentPassword: string,
  newPassword: string,
) {
  await reauthenticateWithPassword(currentPassword);
  await updatePassword(currentUser(), newPassword);
}

/**
 * Deletes the user's lists, groups and settings, then the account itself.
 * The user must have confirmed who they are just before (reauthenticate…),
 * otherwise Firebase refuses to delete the account.
 */
export async function deleteAccount() {
  const user = currentUser();
  await deleteAllUserFiles();
  await deleteUserData(user.uid);
  await clearUserCache(user.uid).catch(() => {});
  await deleteUser(user);
  // Also forget the Google account choice on this device.
  await signOut().catch(() => {});
}
