import { router } from "expo-router";
import * as Notifications from "expo-notifications";
import { useEffect, useState } from "react";
import {
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  Vibration,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Icon } from "@/components/ui/icon";
import { useAppFrameBox } from "@/components/web/app-frame";
import { useWhatsAppColors } from "@/constants/whatsapp";
import { useLists } from "@/data/lists-store";
import { useDateFormatter } from "@/lib/date-format";
import { AlarmSound } from "@/modules/alarm-sound/src";
import {
  canUseDeviceSounds,
  getReminderSound,
  onReminderAlert,
  reminderData,
  type ReminderData,
  snoozeReminder,
  startsLabel,
} from "@/lib/reminders";
import { useSettings } from "@/lib/settings-provider";
import { useStrings } from "@/lib/i18n";

/**
 * Full-page reminder, like an alarm: shown when a reminder fires while the
 * app is open, or when a reminder notification is tapped, if the user chose
 * "Full page" in Settings → Notifications.
 */
export function ReminderAlert() {
  const insets = useSafeAreaInsets();
  const colors = useWhatsAppColors();
  const t = useStrings();
  const formatDate = useDateFormatter();
  const { lists } = useLists();
  const { settings } = useSettings();
  // Wide web windows: the alert fills the app's box, not the whole window.
  const frame = useAppFrameBox();
  // A tapped reminder that launched the app shows right away.
  const [live, setLive] = useState(false);
  // (The web has no notification that could have launched the app.)
  const [reminder, setReminder] = useState<ReminderData | null>(() =>
    Platform.OS === "web"
      ? null
      : fromResponse(Notifications.getLastNotificationResponse()),
  );

  // Reminders that fire while the app is open, and taps on later ones.
  useEffect(() => {
    onReminderAlert((next, isLive) => {
      setReminder(next);
      setLive(isLive);
    });
    const subscription = Notifications.addNotificationResponseReceivedListener(
      (response) => {
        const data = fromResponse(response);
        if (data) {
          setReminder(data);
          setLive(false);
        }
      },
    );
    return () => {
      onReminderAlert(null);
      subscription.remove();
    };
  }, []);

  // Keep vibrating until the alert is answered, like an alarm clock.
  const vibrate = !!reminder && settings.notifyVibrate;
  useEffect(() => {
    if (!vibrate) return;
    Vibration.vibrate([0, 700, 500], true);
    return () => Vibration.cancel();
  }, [vibrate]);

  // A reminder that just fired rings like an alarm until it's answered
  // (one opened from a notification already made its sound).
  const ring = !!reminder && live && settings.notifySound && canUseDeviceSounds;
  useEffect(() => {
    if (!ring) return;
    const uri = getReminderSound()?.uri ?? DEFAULT_ALARM_URI;
    try {
      AlarmSound?.play(uri);
    } catch (error) {
      console.warn("Couldn't play the alarm sound", error);
    }
    return () => AlarmSound?.stop();
  }, [ring]);

  const close = () => {
    setReminder(null);
    Notifications.clearLastNotificationResponseAsync().catch(() => {});
  };

  if (!reminder) return null;
  const list = lists.find((l) => l.id === reminder.listId);
  const snooze = settings.snoozeMinutes;

  return (
    <Modal
      visible
      transparent={!!frame}
      animationType="fade"
      statusBarTranslucent
      onRequestClose={close}
    >
      <View style={[styles.frameBackdrop, !frame && styles.fill]}>
        <View
          style={[styles.box, frame ? [styles.framed, frame] : styles.fill]}
        >
          <View
            style={[
              StyleSheet.absoluteFill,
              { backgroundColor: colors.accent },
            ]}
          />
          <View style={[StyleSheet.absoluteFill, styles.shade]} />
          <View
            style={[
              styles.page,
              {
                paddingTop: insets.top + 48,
                paddingBottom: insets.bottom + 32,
              },
            ]}
          >
            <View style={styles.top}>
              <View style={styles.bell}>
                <Icon name="bell" size={44} color={colors.accent} />
              </View>
              <Text style={styles.kicker}>
                {startsLabel(reminder.minutesBefore)}
              </Text>
              <Text accessibilityRole="header" style={styles.title}>
                {reminder.title}
              </Text>
              <Text style={styles.when}>
                {formatDate.eventDay(reminder.occurrence)} ·{" "}
                {formatDate.time(reminder.occurrence)}
              </Text>
              {list && (
                <Text style={styles.list}>
                  {list.icon} {list.name}
                </Text>
              )}
            </View>

            <View style={[styles.actions, frame && styles.actionsFramed]}>
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  snoozeReminder(reminder, snooze).catch((error) =>
                    console.warn("Couldn't snooze", error),
                  );
                  close();
                }}
                style={({ pressed }) => [
                  styles.button,
                  styles.secondary,
                  pressed && styles.pressed,
                ]}
              >
                <Text style={styles.secondaryText}>
                  {t.reminders.snooze(snooze)}
                </Text>
              </Pressable>
              {list && (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    close();
                    router.push({
                      pathname: "/lists/[id]",
                      params: { id: reminder.listId },
                    });
                  }}
                  style={({ pressed }) => [
                    styles.button,
                    styles.secondary,
                    pressed && styles.pressed,
                  ]}
                >
                  <Text style={styles.secondaryText}>
                    {t.reminders.openList}
                  </Text>
                </Pressable>
              )}
              <Pressable
                accessibilityRole="button"
                onPress={close}
                style={({ pressed }) => [
                  styles.button,
                  styles.primary,
                  pressed && styles.pressed,
                ]}
              >
                <Text style={styles.primaryText}>{t.reminders.dismiss}</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
}

/** Android's "default alarm sound" (Settings.System.DEFAULT_ALARM_ALERT_URI). */
const DEFAULT_ALARM_URI = "content://settings/system/alarm_alert";

/** A tapped reminder that should open the full page, if any. */
function fromResponse(response: Notifications.NotificationResponse | null) {
  if (response?.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) {
    return null;
  }
  const data = reminderData(response.notification.request.content.data);
  return data?.fullScreen ? data : null;
}

const styles = StyleSheet.create({
  frameBackdrop: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(11, 20, 26, 0.45)",
  },
  fill: { flex: 1, alignSelf: "stretch" },
  box: { overflow: "hidden" },
  framed: {
    borderRadius: 10,
    boxShadow: "0 6px 18px rgba(11, 20, 26, 0.25)",
  },
  page: {
    flex: 1,
    paddingHorizontal: 28,
    justifyContent: "space-between",
  },
  shade: { backgroundColor: "rgba(0, 0, 0, 0.55)" },
  top: { alignItems: "center", gap: 10 },
  bell: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },
  kicker: {
    color: "rgba(255, 255, 255, 0.75)",
    fontSize: 15,
    fontWeight: "600",
    letterSpacing: 0.5,
    textTransform: "uppercase",
  },
  title: {
    color: "#FFFFFF",
    fontSize: 34,
    fontWeight: "700",
    textAlign: "center",
  },
  when: { color: "rgba(255, 255, 255, 0.9)", fontSize: 18 },
  list: { color: "rgba(255, 255, 255, 0.9)", fontSize: 15, marginTop: 4 },
  actions: { gap: 12 },
  // Phone-width buttons in the middle, like WhatsApp Web's dialogs.
  actionsFramed: { width: "100%", maxWidth: 420, alignSelf: "center" },
  button: {
    height: 56,
    borderRadius: 28,
    alignItems: "center",
    justifyContent: "center",
  },
  primary: { backgroundColor: "#FFFFFF" },
  primaryText: { color: "#111B21", fontSize: 17, fontWeight: "700" },
  secondary: { backgroundColor: "rgba(255, 255, 255, 0.14)" },
  secondaryText: { color: "#FFFFFF", fontSize: 17, fontWeight: "600" },
  pressed: { opacity: 0.8 },
});
