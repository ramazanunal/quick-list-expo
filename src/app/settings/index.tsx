import { router } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";

import {
  Avatar,
  Divider,
  SettingRow,
  SettingsPage,
} from "@/components/settings/settings-ui";
import type { Option } from "@/components/settings/option-dialog";
import { Icon } from "@/components/ui/icon";
import { useWhatsAppColors } from "@/constants/whatsapp";
import { useAuth } from "@/lib/auth-provider";
import { appVersion } from "@/lib/app-info";
import { findAppStyle } from "@/constants/app-styles";
import { useProfilePhoto } from "@/lib/profile-photo";
import { useSettings, type ThemeSetting } from "@/lib/settings-provider";

const THEME_OPTIONS: Option<ThemeSetting>[] = [
  { value: "system", label: "System default" },
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
];

export default function SettingsScreen() {
  const colors = useWhatsAppColors();
  const { profile } = useAuth();
  const { photo } = useProfilePhoto();
  const { settings } = useSettings();
  const currentTheme = THEME_OPTIONS.find((o) => o.value === settings.theme);
  const currentStyle = findAppStyle(settings.chatStyle);

  return (
    <SettingsPage title="Settings">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Profile: ${profile?.displayName ?? "No name"}`}
        onPress={() => router.push("/settings/profile")}
        style={({ pressed }) => [
          styles.profile,
          pressed && { backgroundColor: colors.pressed },
        ]}
      >
        <Avatar photoURL={photo} size={64} />
        <View style={styles.profileText}>
          <Text
            numberOfLines={1}
            style={[styles.name, { color: colors.headerText }]}
          >
            {profile?.displayName || "Add your name"}
          </Text>
          {profile?.email && (
            <Text
              numberOfLines={1}
              style={[styles.email, { color: colors.subText }]}
            >
              {profile.email}
            </Text>
          )}
        </View>
        <Icon name="chevronRight" color={colors.icon} />
      </Pressable>

      <Divider />

      <SettingRow
        icon="key"
        title="Account"
        subtitle="Password, sign-in methods, delete account"
        onPress={() => router.push("/settings/account")}
      />
      <SettingRow
        icon="lists"
        title="Lists"
        subtitle="Date and time format"
        onPress={() => router.push("/settings/lists")}
      />
      <SettingRow
        icon="bell"
        title="Notifications"
        subtitle={
          !settings.remindersEnabled
            ? "Event reminders off"
            : settings.notifyFullScreen
              ? "Full-page alerts, snooze"
              : "Banners, sound, vibration"
        }
        onPress={() => router.push("/settings/notifications")}
      />
      <SettingRow
        icon="theme"
        title="Theme"
        subtitle={`${currentTheme?.label} · ${currentStyle.name} · font size, wallpaper`}
        onPress={() => router.push("/settings/theme")}
      />
      <SettingRow
        icon="help"
        title="Help"
        subtitle="How to use Quick List, app info"
        onPress={() => router.push("/settings/help")}
      />

      <Text style={[styles.footer, { color: colors.subText }]}>
        Quick List · version {appVersion}
      </Text>
    </SettingsPage>
  );
}

const styles = StyleSheet.create({
  profile: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  profileText: { flex: 1, minWidth: 0 },
  name: { fontSize: 20, fontWeight: "500" },
  email: { fontSize: 14, marginTop: 2 },
  footer: {
    fontSize: 13,
    textAlign: "center",
    marginTop: 32,
  },
});
