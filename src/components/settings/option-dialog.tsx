import { Modal, Pressable, StyleSheet, Text, View } from "react-native";

import { useWhatsAppColors } from "@/constants/whatsapp";
import { useStrings } from "@/lib/i18n";

export type Option<T extends string> = {
  value: T;
  label: string;
  /** Example or explanation shown under the label. */
  description?: string;
};

type OptionDialogProps<T extends string> = {
  visible: boolean;
  title: string;
  options: Option<T>[];
  value: T;
  onSelect: (value: T) => void;
  onClose: () => void;
};

/** WhatsApp-style radio list in a dialog; picking an option closes it. */
export function OptionDialog<T extends string>({
  visible,
  title,
  options,
  value,
  onSelect,
  onClose,
}: OptionDialogProps<T>) {
  const colors = useWhatsAppColors();
  const t = useStrings();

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
        {/* Stops taps inside the card from closing the dialog. */}
        <Pressable
          style={[styles.card, { backgroundColor: colors.header }]}
          accessibilityRole="radiogroup"
          accessibilityLabel={title}
        >
          <Text style={[styles.title, { color: colors.headerText }]}>
            {title}
          </Text>

          {options.map((option) => {
            const selected = option.value === value;
            return (
              <Pressable
                key={option.value}
                accessibilityRole="radio"
                accessibilityState={{ checked: selected }}
                onPress={() => {
                  onSelect(option.value);
                  onClose();
                }}
                style={({ pressed }) => [
                  styles.option,
                  pressed && { backgroundColor: colors.pressed },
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
                      style={[
                        styles.radioDot,
                        { backgroundColor: colors.accent },
                      ]}
                    />
                  )}
                </View>
                <View style={styles.optionText}>
                  <Text style={[styles.label, { color: colors.headerText }]}>
                    {option.label}
                  </Text>
                  {option.description && (
                    <Text
                      style={[styles.description, { color: colors.subText }]}
                    >
                      {option.description}
                    </Text>
                  )}
                </View>
              </Pressable>
            );
          })}

          <View style={styles.actions}>
            <Pressable accessibilityRole="button" hitSlop={8} onPress={onClose}>
              <Text style={[styles.cancel, { color: colors.accent }]}>
                {t.common.cancel}
              </Text>
            </Pressable>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.45)",
    alignItems: "center",
    justifyContent: "center",
    padding: 32,
  },
  card: {
    width: "100%",
    maxWidth: 400,
    borderRadius: 24,
    paddingTop: 22,
    paddingBottom: 12,
  },
  title: {
    fontSize: 20,
    fontWeight: "500",
    paddingHorizontal: 24,
    marginBottom: 12,
  },
  option: {
    flexDirection: "row",
    alignItems: "center",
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
    marginRight: 20,
  },
  radioDot: { width: 10, height: 10, borderRadius: 5 },
  optionText: { flex: 1 },
  label: { fontSize: 16 },
  description: { fontSize: 13, marginTop: 2 },
  actions: {
    alignItems: "flex-end",
    paddingHorizontal: 24,
    paddingTop: 12,
  },
  cancel: { fontSize: 15, fontWeight: "600" },
});
