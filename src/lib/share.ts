import * as Clipboard from "expo-clipboard";
import { Directory, File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";
import { Share } from "react-native";

import type { Attachment } from "@/data/todo-lists";
import { getStrings } from "@/lib/i18n";

/** The web downloads files instead of sharing them (share.web.ts). */
export const downloadsFiles = false;
export const canShareText = true;

/** Opens the phone's share sheet with plain text. */
export async function shareText(text: string) {
  await Share.share({ message: text });
}

export async function copyText(text: string) {
  await Clipboard.setStringAsync(text);
}

/**
 * Shares the real file (not its link): downloads it to a "share" folder in
 * the cache, emptied each time so old copies don't pile up.
 */
export async function shareAttachment(attachment: Attachment) {
  if (!(await Sharing.isAvailableAsync())) {
    throw new Error(getStrings().media.noSharing);
  }
  const folder = new Directory(Paths.cache, "share");
  if (folder.exists) folder.delete();
  folder.create({ idempotent: true });

  const name = attachment.name.replace(/[^\w.-]+/g, "_") || "file";
  const file = await File.downloadFileAsync(
    attachment.url,
    new File(folder, name),
    { idempotent: true },
  );
  await Sharing.shareAsync(file.uri, {
    mimeType: attachment.mimeType,
    dialogTitle: getStrings().media.share,
  });
}
