import * as Device from "expo-device";
import { addDoc, collection, serverTimestamp } from "firebase/firestore";
import { Platform } from "react-native";

import type { Attachment } from "@/data/todo-lists";
import { appVersion } from "@/lib/app-info";
import {
  deleteAttachmentFile,
  uploadAttachment,
  type PickedFile,
} from "@/lib/attachments";
import { db } from "@/lib/firebase";
import { auth } from "@/lib/firebase-auth";
import { getLanguage } from "@/lib/i18n";

export type FeedbackKind = "idea" | "problem" | "question";

export const FEEDBACK_KINDS: FeedbackKind[] = ["idea", "problem", "question"];

/** Longest message the form accepts. */
export const FEEDBACK_MAX_LENGTH = 2000;

/** Most screenshots a problem report can carry. */
export const MAX_SCREENSHOTS = 3;

/**
 * File storage folder for screenshots: users/{uid}/lists/feedback/… on the
 * Worker, which takes any short id here. Deleting the account removes it
 * with the user's other files.
 */
const SCREENSHOT_FOLDER = "feedback";

/** Where a user's feedback is kept: users/{uid}/feedback. */
export const feedbackCol = (uid: string) =>
  collection(db, "users", uid, "feedback");

/** App and phone details that help to reproduce a problem. */
export function deviceInfo() {
  return {
    appVersion,
    platform: Platform.OS,
    osVersion: Device.osVersion ?? String(Platform.Version),
    model: Device.modelName ?? null,
    language: getLanguage(),
  };
}

/** One line describing deviceInfo(), shown to the user before sending. */
export function deviceInfoText() {
  const info = deviceInfo();
  const os =
    info.platform === "ios"
      ? "iOS"
      : info.platform === "android"
        ? "Android"
        : info.platform;
  return [
    `Quick List ${info.appVersion}`,
    info.model,
    `${os} ${info.osVersion}`,
    info.language,
  ]
    .filter(Boolean)
    .join(" · ");
}

/**
 * Saves a feedback message in the user's own Firestore folder, with their
 * account email so the reply can go to them.
 */
export async function sendFeedback(
  kind: FeedbackKind,
  message: string,
  includeInfo: boolean,
  screenshots: PickedFile[] = [],
) {
  const user = auth.currentUser;
  if (!user) throw new Error("Not signed in");

  // Screenshots go to file storage first; the message keeps their links.
  const uploaded: Attachment[] = [];
  try {
    for (const file of screenshots.slice(0, MAX_SCREENSHOTS)) {
      uploaded.push(await uploadAttachment(SCREENSHOT_FOLDER, file, () => {}));
    }
    await addDoc(feedbackCol(user.uid), {
      kind,
      message: message.trim().slice(0, FEEDBACK_MAX_LENGTH),
      email: user.email ?? null,
      device: includeInfo ? deviceInfo() : null,
      screenshots: uploaded.map(({ url, path, width, height }) => ({
        url,
        path,
        width: width ?? null,
        height: height ?? null,
      })),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    // Don't leave files behind for a message that wasn't saved.
    await Promise.all(
      uploaded.map((a) => deleteAttachmentFile(a.path).catch(() => {})),
    );
    throw error;
  }
}
