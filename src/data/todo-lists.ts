import type { LinkPreview } from "@/lib/links";
import type { Repeat } from "@/lib/repeat";

export type TodoList = {
  id: string;
  name: string;
  /** Name of the group this list belongs to, or "" for none. */
  category: string;
  icon: string;
  iconBackground: string;
  preview: string;
  /** Last change, in ms. Formatted for display with useDateFormatter. */
  updatedAt: number;
  completedTasks: number;
  totalTasks: number;
};

export type ListEntry = {
  id: string;
  text: string;
  done: boolean;
  /** Creation time in ms; shown and grouped by day with useDateFormatter. */
  createdAt: number;
  /** Preview of the first link in the text, once it has been fetched. */
  link?: LinkPreview;
  /** A photo, video, voice note or file sent as this item. */
  attachment?: Attachment;
  /** For events: when it happens, in ms. A reminder fires at this time. */
  remindAt?: number;
  /** For events: true if the user turned the reminder off. */
  noReminder?: boolean;
  /** For events: minutes before remindAt that the reminder fires. */
  remindBefore?: number;
  /** For events: how it repeats, starting at remindAt. */
  repeat?: Repeat;
};

export type AttachmentKind = "image" | "video" | "audio" | "file";

export type Attachment = {
  kind: AttachmentKind;
  /** Download URL in Firebase Storage. */
  url: string;
  /** Path in Firebase Storage, used to delete the file with its item. */
  path: string;
  name: string;
  /** Size in bytes. */
  size: number;
  mimeType: string;
  /** Pixel size of photos and videos, to lay out the bubble before loading. */
  width?: number;
  height?: number;
  /** Length of voice notes and videos, in ms. */
  durationMs?: number;
  /** True for voice notes recorded in the app (vs. audio files picked). */
  voice?: boolean;
};

/**
 * Groups every new account starts with. Saved under these names; shown in the
 * app's language with groupLabel().
 */
export const initialGroups = ["Personal", "Work", "Shopping"];
