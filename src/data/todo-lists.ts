import type { LinkPreview } from "@/lib/links";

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
};

/** Groups every new account starts with. */
export const initialGroups = ["Personal", "Work", "Shopping"];
