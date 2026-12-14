import type { ReactNode } from "react";
import { Modal, Pressable, StyleSheet } from "react-native";

import { useWhatsAppColors } from "@/constants/whatsapp";
import { useStrings } from "@/lib/i18n";
import { useWideLayout } from "@/lib/wide-layout";

/**
 * A full-page form: slides up as a page sheet on phones, and on wide web
 * windows opens as a centered dialog instead of covering the whole window.
 */
export function SheetModal({
  visible,
  onClose,
  children,
}: {
  visible: boolean;
  onClose: () => void;
  children: ReactNode;
}) {
  const wide = useWideLayout();
  const colors = useWhatsAppColors();
  const t = useStrings();

  if (!wide) {
    return (
      <Modal
        visible={visible}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={onClose}
      >
        {children}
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
        {/* Stops clicks inside the dialog from closing it. */}
        <Pressable
          style={[styles.dialog, { backgroundColor: colors.background }]}
        >
          {children}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
    backgroundColor: "rgba(0, 0, 0, 0.45)",
  },
  dialog: {
    width: "100%",
    maxWidth: 480,
    height: "100%",
    maxHeight: 720,
    borderRadius: 12,
    overflow: "hidden",
    boxShadow: "0 12px 32px rgba(0, 0, 0, 0.25)",
  },
});
