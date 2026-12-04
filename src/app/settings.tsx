import { Image } from "expo-image";
import { router } from "expo-router";
import { useMemo, useState } from "react";
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { OptionDialog, type Option } from "@/components/settings/option-dialog";
import { Icon, type IconName } from "@/components/ui/icon";
import { useWhatsAppColors } from "@/constants/whatsapp";
import { useAuth } from "@/lib/auth-provider";
import { createDateFormatter } from "@/lib/date-format";
import { useDeviceDateSettings } from "@/lib/device-locale";
import { signOut } from "@/lib/google-sign-in";
import {
  useSettings,
  type DateFormatSetting,
  type TimeFormatSetting,
} from "@/lib/settings-provider";

const DATE_FORMATS: DateFormatSetting[] = [
  "auto",
  "dd/mm/yyyy",
  "mm/dd/yyyy",
  "dd.mm.yyyy",
  "yyyy-mm-dd",
];
const TIME_FORMATS: TimeFormatSetting[] = ["auto", "12h", "24h"];

type Dialog = "date" | "time" | null;

export default function SettingsScreen() {
  const colors = useWhatsAppColors();
  const { user } = useAuth();
  const { settings, updateSettings } = useSettings();
  const { region, uses24h } = useDeviceDateSettings();
  const [dialog, setDialog] = useState<Dialog>(null);
  // Read the clock once when the screen opens, not on every render.
  const [now] = useState(() => Date.now());

  // Examples use today's date/time, formatted exactly as each option would.
  const { dateOptions, timeOptions } = useMemo(() => {
    const formatter = (
      dateFormat: DateFormatSetting,
      timeFormat: TimeFormatSetting,
    ) =>
      createDateFormatter({
        region,
        deviceUses24h: uses24h,
        dateFormat,
        timeFormat,
      });

    const dateOptions: Option<DateFormatSetting>[] = DATE_FORMATS.map(
      (value) => ({
        value,
        label: value === "auto" ? "Automatic" : value.toUpperCase(),
        description:
          value === "auto"
            ? `Your region's format · ${formatter(value, "auto").shortDate(now)}`
            : formatter(value, "auto").shortDate(now),
      }),
    );
    const timeOptions: Option<TimeFormatSetting>[] = TIME_FORMATS.map(
      (value) => ({
        value,
        label:
          value === "auto"
            ? "Automatic"
            : value === "12h"
              ? "12-hour"
              : "24-hour",
        description:
          value === "auto"
            ? `Your phone's setting · ${formatter("auto", value).time(now)}`
            : formatter("auto", value).time(now),
      }),
    );
    return { dateOptions, timeOptions };
  }, [now, region, uses24h]);

  const currentDate = dateOptions.find((o) => o.value === settings.dateFormat);
  const currentTime = timeOptions.find((o) => o.value === settings.timeFormat);

  const confirmSignOut = () => {
    Alert.alert("Sign out?", undefined, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Sign out",
        style: "destructive",
        onPress: () =>
          signOut().catch((error) => {
            console.warn("Sign out failed", error);
            Alert.alert("Couldn't sign out", "Please try again.");
          }),
      },
    ]);
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <SafeAreaView
        edges={["top"]}
        style={[styles.header, { backgroundColor: colors.header }]}
      >
        <View style={styles.headerRow}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Back"
            hitSlop={12}
            onPress={() => router.back()}
            style={styles.iconButton}
          >
            <Icon name="back" color={colors.headerText} />
          </Pressable>
          <Text style={[styles.headerTitle, { color: colors.headerText }]}>
            Settings
          </Text>
        </View>
      </SafeAreaView>

      <ScrollView contentContainerStyle={styles.content}>
        <View style={[styles.profile, { borderBottomColor: colors.divider }]}>
          <View style={[styles.photo, { backgroundColor: colors.chip }]}>
            {user?.photoURL ? (
              <Image
                source={user.photoURL}
                style={styles.photoImage}
                accessibilityIgnoresInvertColors
              />
            ) : (
              <Icon name="person" size={40} color={colors.subText} />
            )}
          </View>
          <View style={styles.profileText}>
            <Text
              numberOfLines={1}
              style={[styles.name, { color: colors.headerText }]}
            >
              {user?.displayName ?? "Quick List user"}
            </Text>
            {user?.email && (
              <Text
                numberOfLines={1}
                style={[styles.email, { color: colors.subText }]}
              >
                {user.email}
              </Text>
            )}
          </View>
        </View>

        <Text style={[styles.section, { color: colors.subText }]}>
          Date and time
        </Text>
        <SettingRow
          icon="calendar"
          title="Date format"
          subtitle={currentDate?.description ?? ""}
          onPress={() => setDialog("date")}
        />
        <SettingRow
          icon="clock"
          title="Time format"
          subtitle={currentTime?.description ?? ""}
          onPress={() => setDialog("time")}
        />

        <View style={[styles.separator, { backgroundColor: colors.divider }]} />

        <SettingRow
          icon="logout"
          title="Sign out"
          danger
          onPress={confirmSignOut}
        />
      </ScrollView>

      <OptionDialog
        visible={dialog === "date"}
        title="Date format"
        options={dateOptions}
        value={settings.dateFormat}
        onSelect={(dateFormat) => updateSettings({ dateFormat })}
        onClose={() => setDialog(null)}
      />
      <OptionDialog
        visible={dialog === "time"}
        title="Time format"
        options={timeOptions}
        value={settings.timeFormat}
        onSelect={(timeFormat) => updateSettings({ timeFormat })}
        onClose={() => setDialog(null)}
      />
    </View>
  );
}

type SettingRowProps = {
  icon: IconName;
  title: string;
  subtitle?: string;
  danger?: boolean;
  onPress: () => void;
};

function SettingRow({
  icon,
  title,
  subtitle,
  danger,
  onPress,
}: SettingRowProps) {
  const colors = useWhatsAppColors();
  const color = danger ? colors.danger : colors.headerText;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityHint={subtitle}
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        pressed && { backgroundColor: colors.pressed },
      ]}
    >
      <Icon
        name={icon}
        color={danger ? colors.danger : colors.subText}
        style={styles.rowIcon}
      />
      <View style={styles.rowText}>
        <Text style={[styles.rowTitle, { color }]}>{title}</Text>
        {subtitle ? (
          <Text style={[styles.rowSubtitle, { color: colors.subText }]}>
            {subtitle}
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {},
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    height: 56,
    paddingHorizontal: 8,
  },
  iconButton: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: "600",
    marginLeft: 12,
  },
  content: { paddingBottom: 32 },
  profile: {
    flexDirection: "row",
    alignItems: "center",
    padding: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  photo: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    marginRight: 16,
  },
  photoImage: { width: 64, height: 64 },
  profileText: { flex: 1, minWidth: 0 },
  name: { fontSize: 20, fontWeight: "500" },
  email: { fontSize: 14, marginTop: 2 },
  section: {
    fontSize: 14,
    fontWeight: "500",
    paddingHorizontal: 16,
    paddingTop: 20,
    paddingBottom: 6,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  rowIcon: { marginRight: 24 },
  rowText: { flex: 1 },
  rowTitle: { fontSize: 16 },
  rowSubtitle: { fontSize: 14, marginTop: 2 },
  separator: {
    height: StyleSheet.hairlineWidth,
    marginVertical: 8,
  },
});
