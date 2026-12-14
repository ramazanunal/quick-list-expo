/** Props of the browser date/time input; see web-date-input.web.tsx. */
export type WebDateInputProps = {
  mode: "date" | "time" | "datetime";
  value: Date;
  /** Latest allowed value (date and datetime modes). */
  max?: Date;
  onChange: (value: Date) => void;
  label: string;
};

/** Phones use the native pickers; this input exists only on the web. */
export function WebDateInput(_props: WebDateInputProps) {
  return null;
}
