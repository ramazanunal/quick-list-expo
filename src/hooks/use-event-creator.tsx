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
import { useStrings } from "@/lib/i18n";

/**
 * Creates events the same way everywhere (a list or the calendar): adds the
 * item, asks for notification permission, offers on-time reminders once, and
 * opens the phone's calendar form if asked. Render `dialogs` in the screen.
 */
export function useEventCreator() {
  const t = useStrings();
  const { addEvent, updateEvent, refreshReminders } = useLists();
  const [offerExactAlarms, setOfferExactAlarms] = useState(false);

  const createEvent = (listId: string, event: NewEvent) => {
    const { title, when, remind, remindBefore, repeat } = event;
    addEvent(listId, title, when.getTime(), remind, remindBefore, repeat);
    return afterSave(event);
  };

  const saveEvent = (listId: string, itemId: string, event: NewEvent) => {
    const { title, when, remind, remindBefore, repeat } = event;
    updateEvent(listId, itemId, {
      title,
      at: when.getTime(),
      remind,
      remindBefore,
      repeat,
    });
    return afterSave(event);
  };

  /** Permission prompts and the phone calendar, after creating or editing. */
  const afterSave = async ({
    title,
    when,
    remind,
    remindBefore,
    repeat,
    addToCalendar,
  }: NewEvent) => {
    if (
      remind &&
      (repeat || when.getTime() - remindBefore * 60_000 > Date.now())
    ) {
      const allowed = await requestReminderPermission().catch(() => false);
      if (allowed) {
        refreshReminders();
        if (await shouldOfferExactAlarms().catch(() => false)) {
          setOfferExactAlarms(true);
        }
      } else {
        Alert.alert(t.calendar.remindersOff, t.calendar.remindersOffMessage);
      }
    }

    if (addToCalendar) {
      addToPhoneCalendar({ title, start: when }).catch((error) => {
        console.warn("Couldn't add to calendar", error);
        Alert.alert(
          t.list.calendarFailed,
          error instanceof Error ? error.message : t.common.tryAgain,
        );
      });
    }
  };

  const dialogs = (
    <ConfirmDialog
      visible={offerExactAlarms}
      title={t.calendar.exactTitle}
      message={t.calendar.exactMessage}
      confirmLabel={t.calendar.turnOn}
      onConfirm={() =>
        requestExactAlarms()
          // Reschedule so existing reminders use exact timing too.
          .then((granted) => granted && refreshReminders())
          .catch(() => {})
      }
      onClose={() => setOfferExactAlarms(false)}
    />
  );

  return { createEvent, saveEvent, dialogs };
}
