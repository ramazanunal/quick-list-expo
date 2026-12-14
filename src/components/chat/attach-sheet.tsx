import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Icon, type IconName } from "@/components/ui/icon";
import { useWhatsAppColors } from "@/constants/whatsapp";
import { useStrings } from "@/lib/i18n";
import { useWideLayout } from "@/lib/wide-layout";

/** Window position of the attach button: its right edge and top. */
export type AttachAnchor = { right: number; top: number };

export type AttachChoice =
  "document" | "camera" | "gallery" | "audio" | "event";

const CHOICES: {
  choice: AttachChoice;
  icon: IconName;
  color: string;
}[] = [
  { choice: "document", icon: "document", color: "#7F66FF" },
  { choice: "camera", icon: "camera", color: "#FF2E74" },
  { choice: "gallery", icon: "gallery", color: "#007BFC" },
  { choice: "audio", icon: "audio", color: "#FA6533" },
  { choice: "event", icon: "calendar", color: "#E5384D" },
];

/** WhatsApp-style attachment menu: a grid of colored round buttons. */
export function AttachSheet({
  visible,
  anchor,
  onSelect,
  onClose,
}: {
  visible: boolean;
  /** Wide web layout: open as a small menu above this point. */
  anchor?: AttachAnchor;
  onSelect: (choice: AttachChoice) => void;
  onClose: () => void;
}) {
  const colors = useWhatsAppColors();
  const t = useStrings();
  const insets = useSafeAreaInsets();
  const wide = useWideLayout();
  const window = useWindowDimensions();

  if (wide) {
    // A compact menu by the button, like WhatsApp Web, not a full-width sheet.
    const position = anchor
      ? {
          right: Math.max(window.width - anchor.right - 8, 8),
          bottom: window.height - anchor.top + 10,
        }
      : { right: 24, bottom: 90 };
    return (
      <Modal
        visible={visible}
        transparent
        animationType="fade"
        onRequestClose={onClose}
      >
        <Pressable
          accessibilityLabel={t.common.close}
          style={styles.flex}
          onPress={onClose}
        >
          <Pressable
            accessibilityLabel={t.list.attach}
            style={[styles.menu, position, { backgroundColor: colors.header }]}
          >
            {CHOICES.map(({ choice, icon, color }) => (
              <Pressable
                key={choice}
                accessibilityRole="button"
                onPress={() => {
                  onClose();
                  onSelect(choice);
                }}
                style={({ pressed, hovered }) => [
                  styles.menuRow,
                  (pressed || hovered) && { backgroundColor: colors.pressed },
                ]}
              >
                <View style={[styles.menuCircle, { backgroundColor: color }]}>
                  <Icon name={icon} size={18} color="#FFFFFF" />
                </View>
                <Text style={[styles.menuLabel, { color: colors.headerText }]}>
                  {t.attach[choice]}
                </Text>
              </Pressable>
            ))}
          </Pressable>
        </Pressable>
      </Modal>
    );
  }

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <Pressable
        accessibilityLabel={t.common.close}
        style={styles.backdrop}
        onPress={onClose}
      >
        <Pressable
          accessibilityLabel={t.list.attach}
          style={[
            styles.card,
            {
              backgroundColor: colors.header,
              marginBottom: 70 + insets.bottom,
            },
          ]}
        >
          {CHOICES.map(({ choice, icon, color }) => (
            <Pressable
              key={choice}
              accessibilityRole="button"
              accessibilityLabel={t.attach[choice]}
              onPress={() => {
                onClose();
                onSelect(choice);
              }}
              style={({ pressed }) => [
                styles.choice,
                pressed && styles.pressed,
              ]}
            >
              <View style={[styles.circle, { backgroundColor: color }]}>
                <Icon name={icon} size={26} color="#FFFFFF" />
              </View>
              <Text style={[styles.label, { color: colors.subText }]}>
                {t.attach[choice]}
              </Text>
            </Pressable>
          ))}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  menu: {
    position: "absolute",
    width: 220,
    paddingVertical: 8,
    borderRadius: 16,
    boxShadow: "0 4px 16px rgba(0, 0, 0, 0.2)",
  },
  menuRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    paddingHorizontal: 16,
    paddingVertical: 9,
  },
  menuCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  menuLabel: { fontSize: 15 },
  backdrop: {
    flex: 1,
    justifyContent: "flex-end",
    paddingHorizontal: 8,
  },
  card: {
    flexDirection: "row",
    flexWrap: "wrap",
    borderRadius: 20,
    paddingVertical: 20,
    paddingHorizontal: 8,
    rowGap: 20,
    boxShadow: "0 4px 16px rgba(0, 0, 0, 0.2)",
  },
  choice: {
    width: "33.33%",
    alignItems: "center",
    gap: 8,
  },
  pressed: { opacity: 0.6 },
  circle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: "center",
    justifyContent: "center",
  },
  label: { fontSize: 13 },
});
