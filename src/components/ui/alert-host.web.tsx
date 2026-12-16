import { useSyncExternalStore } from "react";

import { AlertDialog } from "@/components/ui/dialogs";
import { closeAlert, currentAlert, subscribeToAlerts } from "@/lib/alert.web";

/**
 * Shows the web's alerts as dialogs. It mounts only while there is one, so
 * the browser stacks it above any dialog that is already open.
 */
export function AlertHost() {
  const alert = useSyncExternalStore(
    subscribeToAlerts,
    currentAlert,
    () => null,
  );
  if (!alert) return null;

  return (
    <AlertDialog
      key={alert.id}
      title={alert.title}
      message={alert.message}
      buttons={alert.buttons}
      onClose={() => closeAlert(alert.id)}
    />
  );
}
