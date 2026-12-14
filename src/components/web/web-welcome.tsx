import { Image } from "expo-image";
import { StyleSheet, Text, View } from "react-native";

import { Icon } from "@/components/ui/icon";
import { useWhatsAppColors } from "@/constants/whatsapp";
import { useStrings } from "@/lib/i18n";

/** Right pane of the wide web layout when no list is open. */
export function WebWelcome() {
  const colors = useWhatsAppColors();
  const t = useStrings();
  return (
    <View style={[styles.container, { backgroundColor: colors.inputBar }]}>
      <View style={styles.center}>
        <Image
          source={require("../../../assets/images/icon.png")}
          style={styles.logo}
          accessibilityIgnoresInvertColors
        />
        <Text
          accessibilityRole="header"
          style={[styles.title, { color: colors.headerText }]}
        >
          {t.web.welcomeTitle}
        </Text>
        <Text style={[styles.text, { color: colors.subText }]}>
          {t.web.welcomeText}
        </Text>
      </View>
      <View style={styles.footer}>
        <Icon name="lock" size={14} color={colors.subText} />
        <Text style={[styles.footerText, { color: colors.subText }]}>
          {t.help.yourDataText}
        </Text>
      </View>
      {/* WhatsApp Web's accent strip along the bottom edge. */}
      <View style={[styles.strip, { backgroundColor: colors.accent }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 48,
  },
  logo: { width: 120, height: 120, borderRadius: 28, marginBottom: 28 },
  title: { fontSize: 30, fontWeight: "300", marginBottom: 14 },
  text: {
    fontSize: 14,
    lineHeight: 20,
    textAlign: "center",
    maxWidth: 460,
  },
  footer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingHorizontal: 48,
    paddingBottom: 40,
  },
  footerText: { fontSize: 13, textAlign: "center", maxWidth: 520 },
  strip: { height: 6 },
});
