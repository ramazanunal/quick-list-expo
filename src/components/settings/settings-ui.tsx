import { Image } from "expo-image";
import { router } from "expo-router";
import type { ReactNode } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { Icon, type IconName } from "@/components/ui/icon";
import { useWhatsAppColors } from "@/constants/whatsapp";
import { useStrings } from "@/lib/i18n";

/** A settings screen: WhatsApp-style header with a back button, then content. */
export function SettingsPage({
  title,
  children,
  scroll = true,
}: {
  title: string;
  children: ReactNode;
  /** Set false when the page manages its own scrolling or keyboard. */
  scroll?: boolean;
}) {
  const colors = useWhatsAppColors();
  const t = useStrings();

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <SafeAreaView
        edges={["top"]}
        style={{
          backgroundColor: colors.header,
          borderBottomColor: colors.divider,
          borderBottomWidth: StyleSheet.hairlineWidth,
        }}
      >
        <View style={styles.headerRow}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t.common.back}
            hitSlop={12}
            onPress={() => router.back()}
            style={styles.iconButton}
          >
            <Icon name="back" color={colors.headerIcon} />
          </Pressable>
          <Text
            accessibilityRole="header"
            numberOfLines={1}
            style={[styles.headerTitle, { color: colors.headerText }]}
          >
            {title}
          </Text>
        </View>
      </SafeAreaView>

      {scroll ? (
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
        >
          {children}
        </ScrollView>
      ) : (
        children
      )}
    </View>
  );
}

type SettingRowProps = {
  icon?: IconName;
  title: string;
  subtitle?: string;
  /** Text or control shown at the right end of the row. */
  trailing?: ReactNode;
  danger?: boolean;
  /** Leave out for a row that only shows information. */
  onPress?: () => void;
};

export function SettingRow({
  icon,
  title,
  subtitle,
  trailing,
  danger,
  onPress,
}: SettingRowProps) {
  const colors = useWhatsAppColors();
  const titleColor = danger ? colors.danger : colors.headerText;

  const content = (
    <>
      {icon && (
        <Icon
          name={icon}
          color={danger ? colors.danger : colors.icon}
          style={styles.rowIcon}
        />
      )}
      <View style={styles.rowText}>
        <Text style={[styles.rowTitle, { color: titleColor }]}>{title}</Text>
        {subtitle ? (
          <Text style={[styles.rowSubtitle, { color: colors.subText }]}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {trailing}
    </>
  );

  if (!onPress) {
    return (
      <View accessible style={styles.row}>
        {content}
      </View>
    );
  }

  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        pressed && { backgroundColor: colors.pressed },
      ]}
    >
      {content}
    </Pressable>
  );
}

export function SectionTitle({ children }: { children: string }) {
  const colors = useWhatsAppColors();
  return (
    <Text
      accessibilityRole="header"
      style={[styles.section, { color: colors.subText }]}
    >
      {children}
    </Text>
  );
}

export function Divider() {
  const colors = useWhatsAppColors();
  return <View style={[styles.divider, { backgroundColor: colors.divider }]} />;
}

/** Small explanatory text under a section, like WhatsApp's footnotes. */
export function Footnote({ children }: { children: ReactNode }) {
  const colors = useWhatsAppColors();
  return (
    <Text style={[styles.footnote, { color: colors.subText }]}>{children}</Text>
  );
}

export function Avatar({
  photoURL,
  size,
}: {
  photoURL: string | null | undefined;
  size: number;
}) {
  const colors = useWhatsAppColors();
  return (
    <View
      style={[
        styles.avatar,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: colors.chip,
        },
      ]}
    >
      {photoURL ? (
        <Image
          source={photoURL}
          style={{ width: size, height: size }}
          accessibilityIgnoresInvertColors
        />
      ) : (
        <Icon name="person" size={size * 0.6} color={colors.icon} />
      )}
    </View>
  );
}

/** Full-width WhatsApp-green button used at the bottom of forms. */
export function PrimaryButton({
  title,
  onPress,
  disabled,
  busy,
  danger,
}: {
  title: string;
  onPress: () => void;
  disabled?: boolean;
  busy?: boolean;
  danger?: boolean;
}) {
  const colors = useWhatsAppColors();
  const t = useStrings();
  const inactive = disabled || busy;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: inactive, busy }}
      disabled={inactive}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: danger ? colors.danger : colors.accent },
        (pressed || inactive) && styles.dimmed,
      ]}
    >
      <Text style={[styles.buttonText, { color: colors.badgeText }]}>
        {busy ? t.common.pleaseWait : title}
      </Text>
    </Pressable>
  );
}

/** Keeps rows and forms readable in wide windows; phones never reach it. */
const column = { alignSelf: "center", width: "100%", maxWidth: 720 } as const;

export const settingsStyles = StyleSheet.create({
  /** Horizontal padding for forms inside a settings page. */
  form: { ...column, paddingHorizontal: 16, paddingTop: 16 },
});

const styles = StyleSheet.create({
  container: { flex: 1 },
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
    flex: 1,
    fontSize: 20,
    fontWeight: "600",
    marginLeft: 12,
  },
  content: { ...column, paddingBottom: 32 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingVertical: 14,
    minHeight: 56,
  },
  rowIcon: { marginRight: 24 },
  rowText: { flex: 1 },
  rowTitle: { fontSize: 16 },
  rowSubtitle: { fontSize: 14, marginTop: 2 },
  section: {
    fontSize: 14,
    fontWeight: "500",
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 4,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginVertical: 8,
  },
  footnote: {
    fontSize: 13,
    lineHeight: 18,
    paddingHorizontal: 20,
    paddingTop: 4,
    paddingBottom: 8,
  },
  avatar: {
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  button: {
    height: 48,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 8,
  },
  dimmed: { opacity: 0.6 },
  buttonText: { fontSize: 16, fontWeight: "600" },
});
