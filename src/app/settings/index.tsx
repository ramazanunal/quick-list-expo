import { router } from "expo-router";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import {
  Avatar,
  Divider,
  SettingRow,
  SettingsPage,
} from "@/components/settings/settings-ui";
import { OptionDialog, type Option } from "@/components/settings/option-dialog";
import { Icon } from "@/components/ui/icon";
import { useWhatsAppColors } from "@/constants/whatsapp";
import { useAuth } from "@/lib/auth-provider";
import { appVersion } from "@/lib/app-info";
import { findAppStyle } from "@/constants/app-styles";
import { useProfilePhoto } from "@/lib/profile-photo";
import {
  deviceLanguage,
  LANGUAGES,
  useStrings,
  type LanguageSetting,
} from "@/lib/i18n";
import { useSettings } from "@/lib/settings-provider";

const languageName = (value: string) =>
  LANGUAGES.find((language) => language.value === value)?.name ?? value;

export default function SettingsScreen() {
  const colors = useWhatsAppColors();
  const { profile } = useAuth();
  const { photo } = useProfilePhoto();
  const { settings, updateSettings } = useSettings();
  const t = useStrings();
  const [languageOpen, setLanguageOpen] = useState(false);
  const languageOptions: Option<LanguageSetting>[] = [
    {
      value: "system",
      label: t.settings.languageSystem(languageName(deviceLanguage())),
    },
    ...LANGUAGES.map((language) => ({
      value: language.value,
      label: language.name,
    })),
  ];
  const currentLanguage = languageOptions.find(
    (option) => option.value === settings.language,
  );
  const currentStyle = findAppStyle(settings.chatStyle, settings.customStyles);

  return (
    <SettingsPage title={t.settings.title}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t.settings.profileLabel(
          profile?.displayName ?? t.settings.noName,
        )}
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
            {profile?.displayName || t.settings.addYourName}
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
        title={t.settings.account}
        subtitle={t.settings.accountSubtitle}
        onPress={() => router.push("/settings/account")}
      />
      <SettingRow
        icon="lists"
        title={t.settings.lists}
        subtitle={t.settings.listsSubtitle}
        onPress={() => router.push("/settings/lists")}
      />
      <SettingRow
        icon="bell"
        title={t.settings.notifications}
        subtitle={
          !settings.remindersEnabled
            ? t.settings.remindersOff
            : settings.notifyFullScreen
              ? t.settings.fullPageSubtitle
              : t.settings.bannerSubtitle
        }
        onPress={() => router.push("/settings/notifications")}
      />
      <SettingRow
        icon="theme"
        title={t.settings.theme}
        subtitle={t.settings.themeSubtitle(
          t.themeMode[settings.theme],
          t.styles[currentStyle.id] ?? currentStyle.name,
        )}
        onPress={() => router.push("/settings/theme")}
      />
      <SettingRow
        icon="globe"
        title={t.settings.language}
        subtitle={currentLanguage?.label}
        onPress={() => setLanguageOpen(true)}
      />
      <SettingRow
        icon="help"
        title={t.settings.help}
        subtitle={t.settings.helpSubtitle}
        onPress={() => router.push("/settings/help")}
      />

      <Text style={[styles.footer, { color: colors.subText }]}>
        {t.settings.version(appVersion)}
      </Text>

      <OptionDialog
        visible={languageOpen}
        title={t.settings.language}
        options={languageOptions}
        value={settings.language}
        onSelect={(language) => updateSettings({ language })}
        onClose={() => setLanguageOpen(false)}
      />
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
