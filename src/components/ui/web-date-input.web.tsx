import { useColorScheme } from "react-native";

import { useWhatsAppColors } from "@/constants/whatsapp";
import type { WebDateInputProps } from "./web-date-input";

const pad = (n: number) => String(n).padStart(2, "0");
const dayPart = (d: Date) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const timePart = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;

const TYPES = { date: "date", time: "time", datetime: "datetime-local" };

/** The input's value in local time, as the browser expects it. */
function toValue(mode: WebDateInputProps["mode"], d: Date) {
  if (mode === "date") return dayPart(d);
  if (mode === "time") return timePart(d);
  return `${dayPart(d)}T${timePart(d)}`;
}

/** Reads the input's value back, keeping the other parts of `base`. */
function fromValue(mode: WebDateInputProps["mode"], text: string, base: Date) {
  const next = new Date(base);
  const [day, time] =
    mode === "datetime"
      ? text.split("T")
      : mode === "date"
        ? [text]
        : [undefined, text];
  if (day) {
    const [y, m, d] = day.split("-").map(Number);
    next.setFullYear(y, m - 1, d);
  }
  if (time) {
    const [h, min] = time.split(":").map(Number);
    next.setHours(h, min, 0, 0);
  }
  return Number.isNaN(next.getTime()) ? null : next;
}

/**
 * The browser's own date or time picker, styled like a dialog row. The
 * phone pickers (@react-native-community/datetimepicker) don't run on the web.
 */
export function WebDateInput({
  mode,
  value,
  max,
  onChange,
  label,
}: WebDateInputProps) {
  const colors = useWhatsAppColors();
  const dark = useColorScheme() === "dark";
  return (
    <input
      type={TYPES[mode]}
      aria-label={label}
      value={toValue(mode, value)}
      max={max && mode !== "time" ? toValue(mode, max) : undefined}
      onChange={(event) => {
        // Cleared or half-typed values are ignored until they're complete.
        if (!event.target.value) return;
        const next = fromValue(mode, event.target.value, value);
        if (next) onChange(next);
      }}
      style={{
        flex: 1,
        minWidth: 0,
        padding: "6px 0",
        border: "none",
        outline: "none",
        background: "transparent",
        color: colors.headerText,
        accentColor: colors.accent,
        colorScheme: dark ? "dark" : "light",
        font: "inherit",
        fontSize: 16,
        cursor: "pointer",
      }}
    />
  );
}
