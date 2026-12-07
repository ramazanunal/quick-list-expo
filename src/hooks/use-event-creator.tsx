import { useState } from "react";
import { Alert } from "react-native";

import type { NewEvent } from "@/components/chat/event-dialog";
import { ConfirmDialog } from "@/components/ui/dialogs";
import { useLists } from "@/data/lists-store";
import {
  addToPhoneCalendar,
  requestExactAlarms,
  requestReminderPermission,
  shouldOfferExactAlarms,
} from "@/lib/reminders";

/**
 * Creates events the same way everywhere (a list or the calendar): adds the
 * item, asks for notification permission, offers on-time reminders once, and
 * opens the phone's calendar form if asked. Render `dialogs` in the screen.
 */
export function useEventCreator() {
  const { addEvent, refreshReminders } = useLists();
  const [offerExactAlarms, setOfferExactAlarms] = useState(false);

  const createEvent = async (
    listId: string,
    { title, when, remind, addToCalendar }: NewEvent,
  ) => {
    addEvent(listId, title, when.getTime(), remind);

    if (remind && when.getTime() > Date.now()) {
      const allowed = await requestReminderPermission().catch(() => false);
      if (allowed) {
        refreshReminders();
        if (await shouldOfferExactAlarms().catch(() => false)) {
          setOfferExactAlarms(true);
        }
      } else {
        Alert.alert(
          "Reminders are off",
          "Allow notifications for Quick List in your phone's settings to get event reminders.",
        );
      }
    }

    if (addToCalendar) {
      addToPhoneCalendar({ title, start: when }).catch((error) => {
        console.warn("Couldn't add to calendar", error);
        Alert.alert(
          "Couldn't add to your calendar",
          error instanceof Error ? error.message : "Please try again.",
        );
      });
    }
  };

  const dialogs = (
    <ConfirmDialog
      visible={offerExactAlarms}
      title="Get reminders on time?"
      message={
        'Without the "Alarms & reminders" permission, Android may deliver reminders several minutes late. Turn it on for Quick List on the next screen.'
      }
      confirmLabel="Turn on"
      onConfirm={() =>
        requestExactAlarms()
          // Reschedule so existing reminders use exact timing too.
          .then((granted) => granted && refreshReminders())
          .catch(() => {})
      }
      onClose={() => setOfferExactAlarms(false)}
    />
  );

  return { createEvent, dialogs };
}
