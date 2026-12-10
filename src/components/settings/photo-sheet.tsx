import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Icon, type IconName } from "@/components/ui/icon";
import { useWhatsAppColors } from "@/constants/whatsapp";

export type PhotoAction = "camera" | "library" | "google" | "remove";

type PhotoSheetProps = {
  visible: boolean;
  /** Show "Remove": there is a photo to take away. */
  canRemove: boolean;
  /** Show "Google": the user can go back to their Google photo. */
  canUseGoogle: boolean;
  onSelect: (action: PhotoAction) => void;
  onClose: () => void;
};

/** WhatsApp-style "Profile photo" bottom sheet with round action buttons. */
export function PhotoSheet({
  visible,
  canRemove,
  canUseGoogle,
  onSelect,
  onClose,
}: PhotoSheetProps) {
  const colors = useWhatsAppColors();
  const insets = useSafeAreaInsets();

  const actions: { action: PhotoAction; label: string; icon: IconName }[] = [
    { action: "camera", label: "Camera", icon: "camera" },
    { action: "library", label: "Gallery", icon: "gallery" },
    ...(canUseGoogle
      ? [
          {
            action: "google" as const,
            label: "Google",
            icon: "person" as const,
          },
        ]
      : []),
    ...(canRemove
      ? [
          {
            action: "remove" as const,
            label: "Remove",
            icon: "delete" as const,
          },
        ]
      : []),
  ];

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <Pressable
        accessibilityLabel="Close"
        style={styles.backdrop}
        onPress={onClose}
      >
        {/* Stops taps inside the sheet from closing it. */}
        <Pressable
          style={[
            styles.sheet,
            {
              backgroundColor: colors.header,
              paddingBottom: 24 + insets.bottom,
            },
          ]}
        >
          <View style={[styles.handle, { backgroundColor: colors.divider }]} />
          <View style={styles.titleRow}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close"
              hitSlop={12}
              onPress={onClose}
            >
              <Icon name="close" color={colors.headerIcon} />
            </Pressable>
            <Text style={[styles.title, { color: colors.headerText }]}>
              Profile photo
            </Text>
          </View>

          <View style={styles.actions}>
            {actions.map(({ action, label, icon }) => {
              const danger = action === "remove";
              return (
                <Pressable
                  key={action}
                  accessibilityRole="button"
                  accessibilityLabel={
                    action === "google" ? "Use Google photo" : label
                  }
                  onPress={() => {
                    onClose();
                    onSelect(action);
                  }}
                  style={({ pressed }) => [
                    styles.action,
                    pressed && styles.pressed,
                  ]}
                >
                  <View
                    style={[styles.actionIcon, { borderColor: colors.divider }]}
                  >
                    <Icon
                      name={icon}
                      color={danger ? colors.danger : colors.accent}
                    />
                  </View>
                  <Text style={[styles.actionLabel, { color: colors.subText }]}>
                    {label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: "rgba(0, 0, 0, 0.45)",
  },
  sheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 24,
    paddingTop: 10,
  },
  handle: {
    alignSelf: "center",
    width: 36,
    height: 4,
    borderRadius: 2,
    marginBottom: 16,
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 20,
    marginBottom: 24,
  },
  title: { fontSize: 20, fontWeight: "600" },
  actions: { flexDirection: "row", gap: 24 },
  action: { alignItems: "center", gap: 8 },
  pressed: { opacity: 0.6 },
  actionIcon: {
    width: 60,
    height: 60,
    borderRadius: 30,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  actionLabel: { fontSize: 13 },
});
