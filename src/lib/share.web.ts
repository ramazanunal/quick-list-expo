import * as Clipboard from "expo-clipboard";

import type { Attachment } from "@/data/todo-lists";

/** Browsers save files instead of sharing them. */
export const downloadsFiles = true;

/** Some browsers, like Firefox on computers, can't share text. */
export const canShareText =
  typeof navigator !== "undefined" && typeof navigator.share === "function";

/** Opens the browser's share window with plain text. */
export async function shareText(text: string) {
  try {
    await navigator.share({ text });
  } catch (error) {
    // Closing the share window isn't a failure.
    if (error instanceof DOMException && error.name === "AbortError") return;
    throw error;
  }
}

export async function copyText(text: string) {
  await Clipboard.setStringAsync(text);
}

/** Downloads the file under its own name. */
export async function shareAttachment(attachment: Attachment) {
  // Fetched first: browsers ignore `download` on links to other sites.
  const response = await fetch(attachment.url);
  if (!response.ok) throw new Error(`Download failed (${response.status})`);
  const url = URL.createObjectURL(await response.blob());
  const link = document.createElement("a");
  link.href = url;
  link.download = attachment.name || "file";
  document.body.appendChild(link);
  link.click();
  link.remove();
  // Give the browser time to start saving before letting go of the file.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
