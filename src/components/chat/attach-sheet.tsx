import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Icon, type IconName } from "@/components/ui/icon";
import { useWhatsAppColors } from "@/constants/whatsapp";

export type AttachChoice =
  "document" | "camera" | "gallery" | "audio" | "event";

const CHOICES: {
  choice: AttachChoice;
  label: string;
  icon: IconName;
  color: string;
}[] = [
  { choice: "document", label: "Document", icon: "document", color: "#7F66FF" },
  { choice: "camera", label: "Camera", icon: "camera", color: "#FF2E74" },
  { choice: "gallery", label: "Gallery", icon: "gallery", color: "#007BFC" },
  { choice: "audio", label: "Audio", icon: "audio", color: "#FA6533" },
  { choice: "event", label: "Event", icon: "calendar", color: "#E5384D" },
];

/** WhatsApp-style attachment menu: a grid of colored round buttons. */
export function AttachSheet({
  visible,
  onSelect,
  onClose,
}: {
  visible: boolean;
  onSelect: (choice: AttachChoice) => void;
  onClose: () => void;
}) {
  const colors = useWhatsAppColors();
  const insets = useSafeAreaInsets();

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <Pressable
        accessibilityLabel="Close"
        style={styles.backdrop}
        onPress={onClose}
      >
        <Pressable
          accessibilityLabel="Attach"
          style={[
            styles.card,
            {
              backgroundColor: colors.header,
              marginBottom: 70 + insets.bottom,
            },
          ]}
        >
          {CHOICES.map(({ choice, label, icon, color }) => (
            <Pressable
              key={choice}
              accessibilityRole="button"
              accessibilityLabel={label}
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
                {label}
              </Text>
            </Pressable>
          ))}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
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
