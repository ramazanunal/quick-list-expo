import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Calendar from "expo-calendar";
import * as Notifications from "expo-notifications";
import { AndroidImportance } from "expo-notifications";
import { useSyncExternalStore } from "react";
import { Platform } from "react-native";

import { AlarmSound, type DeviceSound } from "@/modules/alarm-sound/src";
import { getStrings } from "@/lib/i18n";
import { offsetLabel } from "@/lib/reminder-offsets";
import {
  addWebReminder,
  clearWebReminders,
  setWebReminders,
} from "@/lib/web-reminder-timer";

/** One event reminder, mirrored in users/{uid}/reminders/{itemId}. */
export type Reminder = {
  itemId: string;
  listId: string;
  title: string;
  /** When the notification fires, in ms. */
  remindAt: number;
  /** How many minutes before the event that is (0 = at the event). */
  minutesBefore: number;
  /** When this occurrence of the event happens (repeating events have many). */
  occurrence: number;
};

const ID_PREFIX = "reminder-";
const SNOOZE_PREFIX = "snooze-";

/** The user's notification settings (Settings → Notifications). */
export type ReminderPrefs = {
  enabled: boolean;
  sound: boolean;
  vibrate: boolean;
  /** Show a full-page alert instead of a banner (in the app). */
  fullScreen: boolean;
  /** App language: notification text is written in it. */
  language: string;
};

let prefs: ReminderPrefs = {
  enabled: true,
  sound: true,
  vibrate: true,
  fullScreen: false,
  language: "en",
};
/** The last reminders synced, so a settings change can reschedule them. */
let latest: Reminder[] | null = null;

export function getReminderPrefs() {
  return prefs;
}

/** Applies new notification settings, rescheduling reminders to match. */
export function setReminderPrefs(next: ReminderPrefs) {
  if (
    next.enabled === prefs.enabled &&
    next.sound === prefs.sound &&
    next.vibrate === prefs.vibrate &&
    next.fullScreen === prefs.fullScreen &&
    next.language === prefs.language
  ) {
    return;
  }
  // Channel names are shown in the phone's settings: rename them too.
  if (next.language !== prefs.language) channelReady = null;
  prefs = next;
  if (latest) {
    syncReminders(latest).catch((error) =>
      console.warn("Failed to reschedule reminders", error),
    );
  }
}

/**
 * Android fixes sound and vibration per channel once it's created, so each
 * combination gets its own channel; reminders use the one matching prefs.
 */
const CHANNELS: {
  id: string;
  name: keyof ReturnType<typeof getStrings>["reminders"]["channels"];
  sound: boolean;
  vibrate: boolean;
}[] = [
  {
    id: "event-reminders",
    name: "all",
    sound: true,
    vibrate: true,
  },
  {
    id: "event-reminders-sound",
    name: "soundOnly",
    sound: true,
    vibrate: false,
  },
  {
    id: "event-reminders-vibrate",
    name: "vibrateOnly",
    sound: false,
    vibrate: true,
  },
  {
    id: "event-reminders-quiet",
    name: "silent",
    sound: false,
    vibrate: false,
  },
];

const OLD_CHANNELS = [
  "reminders",
  "reminders-sound",
  "reminders-vibrate",
  "reminders-quiet",
];

// ---- Sound from the phone (Android) ---------------------------------------
// Kept on this device only: sound URIs differ from phone to phone.

const SOUND_KEY = "reminder-sound";
const CUSTOM_PREFIX = "event-reminders-alarm-";
let deviceSound: DeviceSound | null = null;
const soundListeners = new Set<() => void>();

AsyncStorage.getItem(SOUND_KEY)
  .then((stored) => {
    if (!stored) return;
    deviceSound = JSON.parse(stored) as DeviceSound;
    soundListeners.forEach((listener) => listener());
    if (latest) syncReminders(latest).catch(() => {});
  })
  .catch(() => {});

/** The phone sound chosen for reminders, or null for the default sound. */
export function useReminderSound() {
  return useSyncExternalStore(
    (listener) => {
      soundListeners.add(listener);
      return () => soundListeners.delete(listener);
    },
    () => deviceSound,
  );
}

export function getReminderSound() {
  return deviceSound;
}

/** True where the phone's own sounds can be used (Android, new builds). */
export const canUseDeviceSounds = Platform.OS === "android" && !!AlarmSound;

export async function setReminderSound(sound: DeviceSound | null) {
  deviceSound = sound;
  soundListeners.forEach((listener) => listener());
  if (sound) await AsyncStorage.setItem(SOUND_KEY, JSON.stringify(sound));
  else await AsyncStorage.removeItem(SOUND_KEY);
  if (latest) await syncReminders(latest);
}

/** A short stable id for a sound URI, for its channel's name. */
function hashUri(uri: string) {
  let hash = 0;
  for (const char of uri) hash = (hash * 31 + char.charCodeAt(0)) | 0;
  return (hash >>> 0).toString(36);
}

let customChannel: string | null = null;

/**
 * The channel playing the chosen phone sound, created when first needed.
 * Older ones (other sounds) are deleted, since a channel's sound is fixed.
 */
async function ensureCustomChannel(sound: DeviceSound, vibrate: boolean) {
  const id = `${CUSTOM_PREFIX}${hashUri(sound.uri)}-${vibrate ? "v" : "q"}`;
  if (customChannel === id) return id;
  await AlarmSound!.createChannel(
    id,
    getStrings().reminders.customChannel(sound.title),
    sound.uri,
    vibrate,
  );
  const channels = await Notifications.getNotificationChannelsAsync();
  await Promise.all(
    channels
      .filter((c) => c.id.startsWith(CUSTOM_PREFIX) && c.id !== id)
      .map((c) => Notifications.deleteNotificationChannelAsync(c.id)),
  );
  customChannel = id;
  return id;
}

/** The channel for reminders with the current settings. */
async function channelFor(prefs: ReminderPrefs) {
  if (prefs.sound && deviceSound && canUseDeviceSounds) {
    try {
      return await ensureCustomChannel(deviceSound, prefs.vibrate);
    } catch (error) {
      console.warn("Couldn't use the chosen sound", error);
    }
  }
  return channelId(prefs);
}

function channelId({ sound, vibrate }: ReminderPrefs) {
  return CHANNELS.find((c) => c.sound === sound && c.vibrate === vibrate)!.id;
}

/** Data on each reminder notification, read when it fires or is tapped. */
export type ReminderData = {
  kind: "reminder";
  listId: string;
  itemId: string;
  title: string;
  minutesBefore: number;
  occurrence: number;
  /** Open the full-page alert when tapped (the setting when scheduled). */
  fullScreen: boolean;
};

export function reminderData(data: unknown): ReminderData | null {
  const value = data as Partial<ReminderData> | undefined;
  return value?.kind === "reminder" && value.listId && value.itemId
    ? (value as ReminderData)
    : null;
}

/** `live`: it just fired (the alert plays the alarm sound until answered). */
type AlertListener = (reminder: ReminderData, live: boolean) => void;
let alertListener: AlertListener | null = null;

/** The full-page alert registers here to be shown while the app is open. */
export function onReminderAlert(listener: AlertListener | null) {
  alertListener = listener;
}

// While the app is open: a banner, or the full-page alert if chosen.
Notifications.setNotificationHandler({
  handleNotification: async (notification) => {
    const reminder = reminderData(notification.request.content.data);
    const fullPage = !!reminder && prefs.fullScreen && !!alertListener;
    if (fullPage) alertListener!(reminder!, true);
    return {
      shouldShowBanner: !fullPage,
      shouldShowList: true,
      // The full-page alert plays the alarm sound itself, on repeat.
      shouldPlaySound: prefs.sound && !(fullPage && canUseDeviceSounds),
      shouldSetBadge: false,
    };
  },
});

let channelReady: Promise<unknown> | null = null;

/** Android needs a channel before it can show (or ask about) notifications. */
function ensureChannel() {
  if (Platform.OS !== "android") return Promise.resolve();
  channelReady ??= Promise.all([
    ...CHANNELS.map((channel) =>
      Notifications.setNotificationChannelAsync(channel.id, {
        name: getStrings().reminders.channels[channel.name],
        importance: AndroidImportance.HIGH,
        // Leaving sound out uses the phone's default sound; null is silent.
        // (A string would name a custom sound file bundled with the app.)
        ...(channel.sound ? {} : { sound: null }),
        enableVibrate: channel.vibrate,
        vibrationPattern: channel.vibrate ? [0, 400, 200, 400] : null,
      }),
    ),
    // Earlier channels; Android keeps a channel's sound once created, so
    // these were replaced rather than changed. Reminders are rescheduled on
    // the new channels when they sync.
    ...OLD_CHANNELS.map((id) =>
      Notifications.deleteNotificationChannelAsync(id).catch(() => {}),
    ),
  ]);
  return channelReady;
}

/** Asks for notification permission if needed. Resolves true if allowed. */
export async function requestReminderPermission() {
  if (Platform.OS === "web") {
    // Reminders show in the open tab either way; browser notifications also
    // reach the user when the tab is in the background.
    if (
      typeof Notification !== "undefined" &&
      Notification.permission === "default"
    ) {
      await Notification.requestPermission().catch(() => {});
    }
    return true;
  }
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
  latest = reminders;
  if (Platform.OS === "web") {
    setWebReminders(
      ID_PREFIX,
      prefs.enabled
        ? reminders.map((reminder) => ({
            id: `${ID_PREFIX}${reminder.itemId}-${reminder.occurrence}`,
            at: reminder.remindAt,
            fire: () =>
              showOnWeb(
                {
                  kind: "reminder",
                  listId: reminder.listId,
                  itemId: reminder.itemId,
                  title: reminder.title,
                  minutesBefore: reminder.minutesBefore,
                  occurrence: reminder.occurrence,
                  fullScreen: prefs.fullScreen,
                },
                startsLabel(reminder.minutesBefore),
              ),
          }))
        : [],
    );
    return;
  }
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

  if (!prefs.enabled) return;
  const channel = await channelFor(prefs);
  const now = Date.now();
  await Promise.all(
    reminders
      .filter((reminder) => reminder.remindAt > now)
      .map((reminder) =>
        Notifications.scheduleNotificationAsync({
          identifier: `${ID_PREFIX}${reminder.itemId}-${reminder.occurrence}`,
          content: {
            title: reminder.title,
            body: `${startsLabel(reminder.minutesBefore)} · Quick List`,
            sound: prefs.sound,
            data: {
              kind: "reminder",
              listId: reminder.listId,
              itemId: reminder.itemId,
              title: reminder.title,
              minutesBefore: reminder.minutesBefore,
              occurrence: reminder.occurrence,
              fullScreen: prefs.fullScreen,
            } satisfies ReminderData,
          },
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.DATE,
            date: reminder.remindAt,
            channelId: channel,
          },
        }),
      ),
  );
}

/** "Starting now" or "Starts in 15 min", in the app's language. */
export function startsLabel(minutesBefore: number) {
  const t = getStrings().reminders;
  return minutesBefore === 0
    ? t.startingNow
    : t.startsIn(offsetLabel(minutesBefore));
}

/** Reminds again in `minutes`, e.g. from the full-page alert's Snooze. */
export async function snoozeReminder(reminder: ReminderData, minutes: number) {
  if (Platform.OS === "web") {
    addWebReminder({
      id: `${SNOOZE_PREFIX}${reminder.itemId}-${Date.now()}`,
      at: Date.now() + minutes * 60_000,
      fire: () =>
        showOnWeb(
          { ...reminder, fullScreen: prefs.fullScreen },
          getStrings().reminders.snoozed,
        ),
    });
    return;
  }
  await ensureChannel();
  const channel = await channelFor(prefs);
  await Notifications.scheduleNotificationAsync({
    // Not "reminder-…", so syncing reminders leaves snoozes alone.
    identifier: `${SNOOZE_PREFIX}${reminder.itemId}-${Date.now()}`,
    content: {
      title: reminder.title,
      body: `${getStrings().reminders.snoozed} · Quick List`,
      sound: prefs.sound,
      data: {
        ...reminder,
        fullScreen: prefs.fullScreen,
      } satisfies ReminderData,
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      date: Date.now() + minutes * 60_000,
      channelId: channel,
    },
  });
}

/**
 * A reminder that's due on the web: a browser notification (if allowed),
 * and the full-page alert if chosen, or if the browser can't notify.
 */
function showOnWeb(reminder: ReminderData, body: string) {
  const canNotify =
    typeof Notification !== "undefined" &&
    Notification.permission === "granted";
  const fullPage = (reminder.fullScreen || !canNotify) && !!alertListener;
  if (canNotify && (!fullPage || document.hidden)) {
    const notification = new Notification(reminder.title, {
      body: `${body} · Quick List`,
      tag: `${reminder.itemId}-${reminder.occurrence}`,
      silent: !prefs.sound,
      requireInteraction: true,
    });
    notification.onclick = () => {
      window.focus();
      notification.close();
      alertListener?.(reminder, false);
    };
  }
  if (fullPage) alertListener!(reminder, true);
  if (prefs.sound && !document.hidden) playChime();
}

/** A short two-note chime for reminders in the open tab (web only). */
function playChime() {
  try {
    const Context =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!Context) return;
    const audio = new Context();
    [880, 1175].forEach((frequency, index) => {
      const start = audio.currentTime + index * 0.22;
      const tone = audio.createOscillator();
      const gain = audio.createGain();
      tone.type = "sine";
      tone.frequency.value = frequency;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.25, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.5);
      tone.connect(gain).connect(audio.destination);
      tone.start(start);
      tone.stop(start + 0.5);
    });
    setTimeout(() => audio.close().catch(() => {}), 1500);
  } catch {
    // Browsers may block sound until the page has been clicked.
  }
}

/** Cancels every reminder on this device, e.g. when signing out. */
export async function cancelAllReminders() {
  latest = null;
  if (Platform.OS === "web") {
    clearWebReminders();
    return;
  }
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(
    scheduled
      .filter(
        (request) =>
          request.identifier.startsWith(ID_PREFIX) ||
          request.identifier.startsWith(SNOOZE_PREFIX),
      )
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
    throw new Error(getStrings().permissions.calendar);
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
