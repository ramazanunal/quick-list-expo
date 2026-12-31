import type { AlertButton } from "react-native";

import { getStrings } from "@/lib/i18n";

export type WebAlert = {
  id: number;
  title: string;
  message?: string;
  buttons: AlertButton[];
};

// Alerts wait their turn; <AlertHost> shows the first one.
let queue: WebAlert[] = [];
let nextId = 0;
const listeners = new Set<() => void>();

function update(next: WebAlert[]) {
  queue = next;
  listeners.forEach((listener) => listener());
}

/** Same call as React Native's Alert, which does nothing on the web. */
export const Alert = {
  alert(title: string, message?: string, buttons?: AlertButton[]) {
    update([
      ...queue,
      {
        id: nextId++,
        title,
        message,
        buttons: buttons?.length ? buttons : [{ text: getStrings().common.ok }],
      },
    ]);
  },
};

export function subscribeToAlerts(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function currentAlert(): WebAlert | null {
  return queue[0] ?? null;
}

export function closeAlert(id: number) {
  update(queue.filter((alert) => alert.id !== id));
}
