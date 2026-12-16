import { Image } from "expo-image";
import { StatusBar } from "expo-status-bar";
import { useVideoPlayer, VideoView } from "expo-video";
import { useState } from "react";
import {
  FlatList,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Icon } from "@/components/ui/icon";
import type { Attachment } from "@/data/todo-lists";
import { useStrings } from "@/lib/i18n";

type MediaViewerProps = {
  /** The photo or video to open; null when closed. */
  attachment: Attachment | null;
  /** All photos and videos to swipe through, in order. */
  items?: Attachment[];
  onClose: () => void;
};

/**
 * Full-screen black viewer, like WhatsApp's: swipe left and right to move
 * between the photos and videos in `items`.
 */
export function MediaViewer({ attachment, items, onClose }: MediaViewerProps) {
  return (
    <Modal
      visible={attachment !== null}
      animationType="fade"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      {attachment && (
        <Pager attachment={attachment} items={items} onClose={onClose} />
      )}
    </Modal>
  );
}

function Pager({
  attachment,
  items,
  onClose,
}: MediaViewerProps & { attachment: Attachment }) {
  const insets = useSafeAreaInsets();
  const t = useStrings();
  const { width } = useWindowDimensions();
  const start = items?.findIndex((item) => item.url === attachment.url) ?? -1;
  const pages = start >= 0 && items ? items : [attachment];
  const [index, setIndex] = useState(Math.max(start, 0));

  return (
    <View style={styles.container}>
      {/* White clock and battery icons on black. */}
      <StatusBar style="light" />
      <FlatList
        data={pages}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        keyExtractor={(item) => item.url}
        initialScrollIndex={Math.max(start, 0)}
        getItemLayout={(_, i) => ({
          length: width,
          offset: width * i,
          index: i,
        })}
        windowSize={3}
        initialNumToRender={1}
        onMomentumScrollEnd={(event) =>
          setIndex(Math.round(event.nativeEvent.contentOffset.x / width))
        }
        renderItem={({ item, index: i }) => (
          <View style={{ width }}>
            {item.kind === "video" ? (
              // Only the page on screen gets a player, so others don't play.
              i === index ? (
                <VideoContent url={item.url} />
              ) : (
                <View style={styles.placeholder}>
                  <Icon name="play" size={40} color="#FFFFFF" />
                </View>
              )
            ) : (
              <Image
                source={item.url}
                style={styles.fill}
                contentFit="contain"
                recyclingKey={item.url}
                accessibilityIgnoresInvertColors
              />
            )}
          </View>
        )}
      />

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t.common.close}
        hitSlop={12}
        onPress={onClose}
        style={[styles.close, { top: insets.top + 8 }]}
      >
        <Icon name="close" color="#FFFFFF" />
      </Pressable>
      {pages.length > 1 && (
        <Text style={[styles.counter, { top: insets.top + 18 }]}>
          {index + 1} / {pages.length}
        </Text>
      )}
    </View>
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
  placeholder: { flex: 1, alignItems: "center", justifyContent: "center" },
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
  counter: {
    position: "absolute",
    alignSelf: "center",
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "600",
  },
});
