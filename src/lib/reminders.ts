import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Calendar from "expo-calendar";
import * as Notifications from "expo-notifications";
import { AndroidImportance } from "expo-notifications";
import { Platform } from "react-native";

/** One event reminder, mirrored in users/{uid}/reminders/{itemId}. */
export type Reminder = {
  itemId: string;
  listId: string;
  title: string;
  remindAt: number;
};

const CHANNEL_ID = "reminders";
const ID_PREFIX = "reminder-";

// Show reminders as banners even while the app is open.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

let channelReady: Promise<unknown> | null = null;

/** Android needs a channel before it can show (or ask about) notifications. */
function ensureChannel() {
  if (Platform.OS !== "android") return Promise.resolve();
  channelReady ??= Notifications.setNotificationChannelAsync(CHANNEL_ID, {
    name: "Event reminders",
    importance: AndroidImportance.HIGH,
    vibrationPattern: [0, 250, 250, 250],
  });
  return channelReady;
}

/** Asks for notification permission if needed. Resolves true if allowed. */
export async function requestReminderPermission() {
  if (Platform.OS === "web") return false;
  await ensureChannel();
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  if (!current.canAskAgain) return false;
  return (await Notifications.requestPermissionsAsync()).granted;
}

const ASKED_EXACT_KEY = "asked-exact-alarms";

/**
 * True if Android would deliver reminders late (no "Alarms & reminders"
 * permission) and we haven't asked the user about it yet.
 */
export async function shouldOfferExactAlarms() {
  if (Platform.OS !== "android") return false;
  if (await AsyncStorage.getItem(ASKED_EXACT_KEY)) return false;
  const permission = await Notifications.getExactAlarmPermissionsAsync();
  return !permission.granted && permission.canAskAgain;
}

/**
 * Opens Android's "Alarms & reminders" setting. Resolves true if allowed.
 * Only asked once; afterwards the user can change it in system settings.
 */
export async function requestExactAlarms() {
  await AsyncStorage.setItem(ASKED_EXACT_KEY, "1");
  const permission = await Notifications.requestExactAlarmPermissionsAsync();
  return permission.granted;
}

/**
 * Makes this device's scheduled notifications match the user's reminders:
 * each future reminder is scheduled once; anything else is cancelled.
 * Reminders sync through Firestore, so every signed-in device gets them.
 */
export async function syncReminders(reminders: Reminder[]) {
  if (Platform.OS === "web") return;
  const permission = await Notifications.getPermissionsAsync();
  if (!permission.granted) return;
  await ensureChannel();

  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(
    scheduled
      .filter((request) => request.identifier.startsWith(ID_PREFIX))
      .map((request) =>
        Notifications.cancelScheduledNotificationAsync(request.identifier),
      ),
  );

  const now = Date.now();
  await Promise.all(
    reminders
      .filter((reminder) => reminder.remindAt > now)
      .map((reminder) =>
        Notifications.scheduleNotificationAsync({
          identifier: ID_PREFIX + reminder.itemId,
          content: {
            title: reminder.title,
            body: "Event reminder · Quick List",
            data: { listId: reminder.listId, itemId: reminder.itemId },
          },
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.DATE,
            date: reminder.remindAt,
            channelId: CHANNEL_ID,
          },
        }),
      ),
  );
}

/** Cancels every reminder on this device, e.g. when signing out. */
export async function cancelAllReminders() {
  if (Platform.OS === "web") return;
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(
    scheduled
      .filter((request) => request.identifier.startsWith(ID_PREFIX))
      .map((request) =>
        Notifications.cancelScheduledNotificationAsync(request.identifier),
      ),
  );
}

/**
 * Opens the phone's own "new event" form, filled in with the event, so the
 * user can save it to their calendar. Resolves false if not possible.
 */
export async function addToPhoneCalendar(event: {
  title: string;
  start: Date;
  /** Defaults to one hour after start. */
  end?: Date;
}) {
  if (Platform.OS === "web") return false;
  const permission = await Calendar.requestCalendarPermissions(true);
  if (!permission.granted) {
    throw new Error(
      "Quick List needs access to your calendar to add events. You can allow it in your phone's settings.",
    );
  }

  let calendar: Calendar.ExpoCalendar | undefined;
  if (Platform.OS === "ios") {
    calendar = Calendar.getDefaultCalendarSync();
  } else {
    // Android has no single default calendar: use a writable primary one.
    const calendars = (await Calendar.getCalendars()).filter(
      (c) => c.allowsModifications,
    );
    calendar = calendars.find((c) => c.isPrimary) ?? calendars[0];
  }
  if (!calendar) throw new Error("No calendar on this phone can take events.");

  await calendar.addEventWithForm({
    title: event.title,
    startDate: event.start,
    endDate: event.end ?? new Date(event.start.getTime() + 60 * 60 * 1000),
  });
  return true;
}
