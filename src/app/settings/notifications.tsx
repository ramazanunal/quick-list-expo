import { useEffect, useState } from "react";
import {
  Linking,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";

import {
  Divider,
  Footnote,
  SectionTitle,
  SettingRow,
  SettingsPage,
} from "@/components/settings/settings-ui";
import { ThemedSwitch } from "@/components/ui/themed-switch";
import { useWhatsAppColors } from "@/constants/whatsapp";
import { AlarmSound } from "@/modules/alarm-sound/src";
import {
  canUseDeviceSounds,
  requestExactAlarms,
  setReminderSound,
  useReminderSound,
  requestReminderPermission,
  shouldOfferExactAlarms,
} from "@/lib/reminders";
import { useStrings } from "@/lib/i18n";
import { useSettings, type Settings } from "@/lib/settings-provider";

const SNOOZE_OPTIONS = [5, 10, 15, 30];

export default function NotificationSettingsScreen() {
  const colors = useWhatsAppColors();
  const { settings, updateSettings } = useSettings();
  const enabled = settings.remindersEnabled;
  const sound = useReminderSound();
  const t = useStrings();

  // Android's own picker: alarms, ringtones and notification sounds.
  const chooseSound = () => {
    AlarmSound?.pickSound(sound?.uri ?? null)
      .then((picked) => picked && setReminderSound(picked))
      .catch((error) => console.warn("Couldn't pick a sound", error));
  };

  // Whether Android's "Alarms & reminders" is still off (reminders late).
  const [exactOff, setExactOff] = useState(false);
  useEffect(() => {
    if (Platform.OS !== "android") return;
    shouldOfferExactAlarms()
      .then(setExactOff)
      .catch(() => {});
  }, []);

  const toggle = (key: keyof Settings, label: string) => (
    <ThemedSwitch
      value={!!settings[key]}
      disabled={!enabled}
      onValueChange={(value) => updateSettings({ [key]: value })}
      accessibilityLabel={label}
    />
  );

  return (
    <SettingsPage title={t.notificationSettings.title}>
      <SectionTitle>{t.notificationSettings.eventReminders}</SectionTitle>
      <SettingRow
        icon="bell"
        title={t.notificationSettings.reminders}
        subtitle={t.notificationSettings.remindersSubtitle}
        trailing={
          <ThemedSwitch
            value={enabled}
            onValueChange={(value) => {
              updateSettings({ remindersEnabled: value });
              // Turning them on is a good moment to ask for permission.
              if (value) requestReminderPermission().catch(() => {});
            }}
            accessibilityLabel={t.notificationSettings.reminders}
          />
        }
      />
      <SettingRow
        icon="sound"
        title={t.notificationSettings.sound}
        subtitle={t.notificationSettings.soundSubtitle}
        trailing={toggle("notifySound", t.notificationSettings.sound)}
      />
      {canUseDeviceSounds && (
        <SettingRow
          icon="bell"
          title={t.notificationSettings.reminderSound}
          subtitle={sound?.title ?? t.notificationSettings.defaultSound}
          onPress={enabled && settings.notifySound ? chooseSound : undefined}
        />
      )}
      {canUseDeviceSounds && sound && enabled && settings.notifySound && (
        <SettingRow
          icon="retry"
          title={t.notificationSettings.useDefaultSound}
          onPress={() => setReminderSound(null).catch(() => {})}
        />
      )}
      <SettingRow
        icon="vibrate"
        title={t.notificationSettings.vibrate}
        subtitle={t.notificationSettings.vibrateSubtitle}
        trailing={toggle("notifyVibrate", t.notificationSettings.vibrate)}
      />

      <Divider />
      <SectionTitle>{t.notificationSettings.alertStyle}</SectionTitle>
      {(
        [
          {
            value: false,
            label: t.notificationSettings.banner,
            hint: t.notificationSettings.bannerHint,
          },
          {
            value: true,
            label: t.notificationSettings.fullPage,
            hint: t.notificationSettings.fullPageHint,
          },
        ] as const
      ).map((option) => {
        const selected = settings.notifyFullScreen === option.value;
        return (
          <Pressable
            key={String(option.value)}
            accessibilityRole="radio"
            accessibilityState={{ checked: selected, disabled: !enabled }}
            disabled={!enabled}
            onPress={() => updateSettings({ notifyFullScreen: option.value })}
            style={({ pressed }) => [
              styles.radioRow,
              pressed && { backgroundColor: colors.pressed },
              !enabled && styles.disabled,
            ]}
          >
            <View
              style={[
                styles.radio,
                { borderColor: selected ? colors.accent : colors.subText },
              ]}
            >
              {selected && (
                <View
                  style={[styles.radioDot, { backgroundColor: colors.accent }]}
                />
              )}
            </View>
            <View style={styles.radioText}>
              <Text style={[styles.radioLabel, { color: colors.headerText }]}>
                {option.label}
              </Text>
              <Text style={[styles.radioHint, { color: colors.subText }]}>
                {option.hint}
              </Text>
            </View>
          </Pressable>
        );
      })}
      {settings.notifyFullScreen && (
        <Footnote>{t.notificationSettings.fullPageNote}</Footnote>
      )}

      <SectionTitle>{t.notificationSettings.snoozeFor}</SectionTitle>
      <View accessibilityRole="radiogroup" style={styles.chips}>
        {SNOOZE_OPTIONS.map((minutes) => {
          const selected = settings.snoozeMinutes === minutes;
          return (
            <Pressable
              key={minutes}
              accessibilityRole="radio"
              accessibilityLabel={t.notificationSettings.minutes(minutes)}
              accessibilityState={{ checked: selected }}
              disabled={!enabled}
              onPress={() => updateSettings({ snoozeMinutes: minutes })}
              style={[
                styles.chip,
                {
                  backgroundColor: selected ? colors.chipSelected : colors.chip,
                },
                !enabled && styles.disabled,
              ]}
            >
              <Text
                style={[
                  styles.chipText,
                  {
                    color: selected ? colors.chipTextSelected : colors.chipText,
                  },
                ]}
              >
                {t.notificationSettings.minShort(minutes)}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {/* A browser has no phone settings to open. */}
      {Platform.OS !== "web" && (
        <>
          <Divider />
          <SectionTitle>{t.notificationSettings.phoneSettings}</SectionTitle>
          {exactOff && (
            <SettingRow
              icon="clock"
              title={t.notificationSettings.onTime}
              subtitle={t.notificationSettings.onTimeSubtitle}
              onPress={() =>
                requestExactAlarms()
                  .then((granted) => setExactOff(!granted))
                  .catch(() => {})
              }
            />
          )}
          <SettingRow
            icon="settings"
            title={t.notificationSettings.openSettings}
            subtitle={t.notificationSettings.openSettingsSubtitle}
            onPress={() => Linking.openSettings().catch(() => {})}
          />
          {Platform.OS === "ios" && (
            <Footnote>{t.notificationSettings.iosVibration}</Footnote>
          )}
        </>
      )}
    </SettingsPage>
  );
}

const styles = StyleSheet.create({
  radioRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
    paddingHorizontal: 24,
    paddingVertical: 12,
  },
  radio: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
  },
  radioDot: { width: 10, height: 10, borderRadius: 5 },
  radioText: { flex: 1 },
  radioLabel: { fontSize: 16 },
  radioHint: { fontSize: 13, marginTop: 2 },
  chips: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    paddingHorizontal: 20,
    paddingVertical: 8,
  },
  chip: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 16 },
  chipText: { fontSize: 14, fontWeight: "500" },
  disabled: { opacity: 0.45 },
});
