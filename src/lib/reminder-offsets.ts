/** How long before an event its reminder can fire, in minutes. */
export const REMINDER_OFFSETS = [0, 5, 15, 30, 60, 120, 1440] as const;

/** Short label for a reminder offset: "At time", "15 min", "1 day 2 hours"… */
export function offsetLabel(minutes: number) {
  if (minutes <= 0) return "At time";
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);
  const mins = minutes % 60;
  const plural = (n: number, unit: string) =>
    `${n} ${unit}${n === 1 ? "" : "s"}`;
  return [
    days && plural(days, "day"),
    hours && plural(hours, "hour"),
    mins && `${mins} min`,
  ]
    .filter(Boolean)
    .join(" ");
}

/** Sentence form: "At the time of the event", "1 hour before"… */
export function offsetSentence(minutes: number) {
  return minutes === 0
    ? "At the time of the event"
    : `${offsetLabel(minutes)} before`;
}
