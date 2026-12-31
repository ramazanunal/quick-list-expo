import type { Attachment } from "@/data/todo-lists";

/** The browser handles files itself: open in a new tab, nothing kept. */
export async function openAttachment(attachment: Attachment) {
  window.open(attachment.url, "_blank", "noopener");
}

/** Browsers stream files; nothing is kept. */
export const savesFiles = false;

export async function downloadToDevice(
  attachment: Attachment,
  _options?: {
    onProgress?: (written: number, total: number) => void;
    signal?: AbortSignal;
  },
) {
  return attachment.url;
}

export function deviceUri(_attachment: Attachment): string | null {
  return null;
}

export function useDeviceUri(attachment: Attachment) {
  return attachment.url;
}

export function keepOnDevice(_attachment: Attachment, _sourceUri?: string) {}

export function removeDownloadedCopy(_attachment: Attachment) {}
