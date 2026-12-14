import { useState } from "react";
import {
  KeyboardAvoidingView,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import { useWhatsAppColors } from "@/constants/whatsapp";
import { useStrings } from "@/lib/i18n";

type TextInputDialogProps = {
  visible: boolean;
  title: string;
  initialValue: string;
  placeholder?: string;
  maxLength?: number;
  onSave: (value: string) => void;
  onClose: () => void;
};

/** WhatsApp-style dialog with one text field, a character count and Save. */
export function TextInputDialog(props: TextInputDialogProps) {
  // Mount the form only while open, so it starts from initialValue each time.
  return (
    <Modal
      visible={props.visible}
      transparent
      animationType="fade"
      onRequestClose={props.onClose}
    >
      {props.visible && <DialogForm {...props} />}
    </Modal>
  );
}

function DialogForm({
  title,
  initialValue,
  placeholder,
  maxLength = 25,
  onSave,
  onClose,
}: TextInputDialogProps) {
  const colors = useWhatsAppColors();
  const t = useStrings();
  const [value, setValue] = useState(initialValue);

  const save = () => {
    onSave(value.trim());
    onClose();
  };

  return (
    <KeyboardAvoidingView style={styles.flex} behavior="padding">
      <Pressable
        accessibilityLabel={t.common.close}
        style={styles.backdrop}
        onPress={onClose}
      >
        {/* Stops taps inside the card from closing the dialog. */}
        <Pressable style={[styles.card, { backgroundColor: colors.header }]}>
          <Text style={[styles.title, { color: colors.headerText }]}>
            {title}
          </Text>
          <View style={[styles.field, { borderBottomColor: colors.accent }]}>
            <TextInput
              autoFocus
              accessibilityLabel={title}
              placeholder={placeholder}
              placeholderTextColor={colors.subText}
              value={value}
              onChangeText={setValue}
              maxLength={maxLength}
              returnKeyType="done"
              onSubmitEditing={save}
              style={[styles.input, { color: colors.headerText }]}
            />
            <Text style={[styles.counter, { color: colors.subText }]}>
              {maxLength - value.length}
            </Text>
          </View>
          <View style={styles.actions}>
            <Pressable accessibilityRole="button" hitSlop={8} onPress={onClose}>
              <Text style={[styles.action, { color: colors.accent }]}>
                {t.common.cancel}
              </Text>
            </Pressable>
            <Pressable accessibilityRole="button" hitSlop={8} onPress={save}>
              <Text style={[styles.action, { color: colors.accent }]}>
                {t.common.save}
              </Text>
            </Pressable>
          </View>
        </Pressable>
      </Pressable>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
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
    paddingBottom: 16,
    paddingHorizontal: 24,
  },
  title: { fontSize: 20, fontWeight: "500", marginBottom: 16 },
  field: {
    flexDirection: "row",
    alignItems: "center",
    borderBottomWidth: 2,
  },
  input: { flex: 1, fontSize: 16, paddingVertical: 8 },
  counter: { fontSize: 14, marginLeft: 8 },
  actions: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 28,
    paddingTop: 24,
  },
  action: { fontSize: 15, fontWeight: "600" },
});
