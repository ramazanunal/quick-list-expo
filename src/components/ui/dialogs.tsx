import {
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  type AlertButton,
} from "react-native";

import { Icon, type IconName } from "@/components/ui/icon";
import { useWhatsAppColors } from "@/constants/whatsapp";
import { useStrings } from "@/lib/i18n";

/** Dimmed backdrop + rounded card shared by the app's dialogs. */
function DialogFrame({
  visible,
  onClose,
  label,
  children,
}: {
  visible: boolean;
  onClose: () => void;
  label: string;
  children: React.ReactNode;
}) {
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
          accessibilityLabel={label}
          style={[styles.card, { backgroundColor: colors.header }]}
        >
          {children}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

export type MenuAction = {
  label: string;
  icon: IconName;
  danger?: boolean;
  onPress: () => void;
};

/** WhatsApp-style menu: a title and a list of actions with icons. */
export function ActionMenu({
  visible,
  title,
  actions,
  onClose,
}: {
  visible: boolean;
  title: string;
  actions: MenuAction[];
  onClose: () => void;
}) {
  const colors = useWhatsAppColors();
  const t = useStrings();
  return (
    <DialogFrame visible={visible} onClose={onClose} label={title}>
      <Text
        numberOfLines={1}
        style={[styles.title, { color: colors.headerText }]}
      >
        {title}
      </Text>
      {actions.map((action) => {
        const color = action.danger ? colors.danger : colors.headerText;
        return (
          <Pressable
            key={action.label}
            accessibilityRole="button"
            onPress={() => {
              onClose();
              // iOS can't show a new modal while this one is still closing,
              // so wait for the fade-out before an action opens another.
              if (Platform.OS === "ios") setTimeout(action.onPress, 350);
              else action.onPress();
            }}
            style={({ pressed }) => [
              styles.menuItem,
              pressed && { backgroundColor: colors.pressed },
            ]}
          >
            <Icon
              name={action.icon}
              color={action.danger ? colors.danger : colors.subText}
            />
            <Text style={[styles.menuLabel, { color }]}>{action.label}</Text>
          </Pressable>
        );
      })}
      <View style={styles.actions}>
        <TextButton label={t.common.cancel} onPress={onClose} />
      </View>
    </DialogFrame>
  );
}

/** WhatsApp-style confirmation: title, message, Cancel and a confirm button. */
export function ConfirmDialog({
  visible,
  title,
  message,
  confirmLabel,
  danger,
  onConfirm,
  onClose,
}: {
  visible: boolean;
  title: string;
  message?: string;
  confirmLabel: string;
  danger?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  const colors = useWhatsAppColors();
  const t = useStrings();
  return (
    <DialogFrame visible={visible} onClose={onClose} label={title}>
      <Text style={[styles.title, { color: colors.headerText }]}>{title}</Text>
      {message ? (
        <Text style={[styles.message, { color: colors.subText }]}>
          {message}
        </Text>
      ) : null}
      <View style={styles.actions}>
        <TextButton label={t.common.cancel} onPress={onClose} />
        <TextButton
          label={confirmLabel}
          danger={danger}
          onPress={() => {
            onClose();
            onConfirm();
          }}
        />
      </View>
    </DialogFrame>
  );
}

/** A message with its own buttons, for alerts on the web (alert-host). */
export function AlertDialog({
  title,
  message,
  buttons,
  onClose,
}: {
  title: string;
  message?: string;
  buttons: AlertButton[];
  onClose: () => void;
}) {
  const colors = useWhatsAppColors();
  const t = useStrings();
  return (
    <DialogFrame visible onClose={onClose} label={title}>
      <Text style={[styles.title, { color: colors.headerText }]}>{title}</Text>
      {message ? (
        <Text style={[styles.message, { color: colors.subText }]}>
          {message}
        </Text>
      ) : null}
      <View style={styles.actions}>
        {buttons.map((button, index) => (
          <TextButton
            key={index}
            label={button.text ?? t.common.ok}
            danger={button.style === "destructive"}
            onPress={() => {
              onClose();
              button.onPress?.();
            }}
          />
        ))}
      </View>
    </DialogFrame>
  );
}

function TextButton({
  label,
  danger,
  onPress,
}: {
  label: string;
  danger?: boolean;
  onPress: () => void;
}) {
  const colors = useWhatsAppColors();
  return (
    <Pressable
      accessibilityRole="button"
      hitSlop={8}
      onPress={onPress}
      style={({ pressed }) => pressed && styles.pressed}
    >
      <Text
        style={[
          styles.textButton,
          { color: danger ? colors.danger : colors.accent },
        ]}
      >
        {label}
      </Text>
    </Pressable>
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
    paddingBottom: 16,
  },
  title: {
    fontSize: 20,
    fontWeight: "500",
    paddingHorizontal: 24,
    marginBottom: 12,
  },
  message: {
    fontSize: 15,
    lineHeight: 21,
    paddingHorizontal: 24,
    marginBottom: 8,
  },
  menuItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 20,
    paddingHorizontal: 24,
    paddingVertical: 14,
  },
  menuLabel: { fontSize: 16 },
  actions: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 28,
    paddingHorizontal: 24,
    paddingTop: 16,
  },
  textButton: { fontSize: 15, fontWeight: "600" },
  pressed: { opacity: 0.6 },
});
