/**
 * Browsers can't schedule notifications for later, so on the web reminders
 * are kept here and fired by a timer while Quick List is open in a tab.
 * (Background tabs check less often, so a reminder can be up to a minute late.)
 */

export type WebReminder = {
  /** Same id the phone would use: "reminder-…" or "snooze-…". */
  id: string;
  at: number;
  fire: () => void;
};

/** A reminder this late (e.g. the computer was asleep) is skipped. */
const MAX_LATE = 10 * 60_000;

const pending = new Map<string, WebReminder>();
const fired = new Set<string>();
let timer: ReturnType<typeof setInterval> | null = null;

function check() {
  const now = Date.now();
  for (const reminder of pending.values()) {
    if (reminder.at > now) continue;
    pending.delete(reminder.id);
    if (fired.has(reminder.id) || now - reminder.at > MAX_LATE) continue;
    fired.add(reminder.id);
    try {
      reminder.fire();
    } catch (error) {
      console.warn("Couldn't show the reminder", error);
    }
  }
  if (pending.size === 0 && timer) {
    clearInterval(timer);
    timer = null;
  }
}

function start() {
  if (timer || pending.size === 0) return;
  timer = setInterval(check, 1000);
}

// Catch up as soon as the tab is shown again.
if (typeof document !== "undefined") {
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) check();
  });
}

/** Replaces the reminders whose ids start with `prefix`. */
export function setWebReminders(prefix: string, reminders: WebReminder[]) {
  for (const id of [...pending.keys()]) {
    if (id.startsWith(prefix)) pending.delete(id);
  }
  const now = Date.now();
  for (const reminder of reminders) {
    if (reminder.at > now && !fired.has(reminder.id)) {
      pending.set(reminder.id, reminder);
    }
  }
  start();
}

export function addWebReminder(reminder: WebReminder) {
  pending.set(reminder.id, reminder);
  start();
}

export function clearWebReminders() {
  pending.clear();
  check();
}
