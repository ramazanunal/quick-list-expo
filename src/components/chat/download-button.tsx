import { useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  type StyleProp,
  type ViewStyle,
} from "react-native";

import { Icon } from "@/components/ui/icon";
import type { Attachment } from "@/data/todo-lists";
import { Alert } from "@/lib/alert";
import { useStrings } from "@/lib/i18n";
import { downloadsFiles, shareAttachment } from "@/lib/share";

type DownloadButtonProps = {
  attachment: Attachment;
  color: string;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
};

/**
 * Saves the file to the computer's Downloads folder. Only on the web: on
 * phones files are kept on the device by themselves (lib/open-file).
 */
export function DownloadButton({
  attachment,
  color,
  disabled,
  style,
}: DownloadButtonProps) {
  const t = useStrings();
  const [downloading, setDownloading] = useState(false);
  if (!downloadsFiles) return null;

  const download = () => {
    setDownloading(true);
    shareAttachment(attachment)
      .catch((error) => {
        console.warn("Download failed", error);
        Alert.alert(t.media.downloadFailed, t.common.tryAgain);
      })
      .finally(() => setDownloading(false));
  };

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${t.media.download}: ${attachment.name}`}
      accessibilityState={{ busy: downloading }}
      disabled={disabled || downloading}
      hitSlop={8}
      onPress={download}
      style={({ hovered }) => [styles.button, hovered && styles.hovered, style]}
    >
      {downloading ? (
        <ActivityIndicator size="small" color={color} />
      ) : (
        <Icon name="download" size={22} color={color} />
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  hovered: { backgroundColor: "rgba(127, 127, 127, 0.18)" },
});
