import { Image } from "expo-image";
import { useVideoPlayer, VideoView } from "expo-video";
import { Modal, Pressable, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Icon } from "@/components/ui/icon";
import type { Attachment } from "@/data/todo-lists";

/** Full-screen black viewer for a photo or video, like WhatsApp's. */
export function MediaViewer({
  attachment,
  onClose,
}: {
  attachment: Attachment | null;
  onClose: () => void;
}) {
  const insets = useSafeAreaInsets();

  return (
    <Modal
      visible={attachment !== null}
      animationType="fade"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <View style={styles.container}>
        {attachment?.kind === "video" ? (
          <VideoContent url={attachment.url} />
        ) : attachment ? (
          <Image
            source={attachment.url}
            style={styles.fill}
            contentFit="contain"
            accessibilityIgnoresInvertColors
          />
        ) : null}

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close"
          hitSlop={12}
          onPress={onClose}
          style={[styles.close, { top: insets.top + 8 }]}
        >
          <Icon name="close" color="#FFFFFF" />
        </Pressable>
      </View>
    </Modal>
  );
}

function VideoContent({ url }: { url: string }) {
  const player = useVideoPlayer(url, (p) => p.play());
  return (
    <VideoView
      player={player}
      style={styles.fill}
      contentFit="contain"
      nativeControls
      fullscreenOptions={{ enable: true }}
    />
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#000000" },
  fill: { flex: 1 },
  close: {
    position: "absolute",
    left: 12,
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "rgba(0, 0, 0, 0.4)",
    alignItems: "center",
    justifyContent: "center",
  },
});
