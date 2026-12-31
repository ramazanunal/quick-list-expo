import { Image } from "expo-image";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { DownloadButton } from "@/components/chat/download-button";
import { VideoPlayer } from "@/components/chat/video-player";
import { Icon } from "@/components/ui/icon";
import type { Attachment } from "@/data/todo-lists";
import { useStrings } from "@/lib/i18n";
import { formatBytes } from "@/lib/attachments";
import {
  deviceUri,
  downloadToDevice,
  keepOnDevice,
  savesFiles,
  useDeviceUri,
} from "@/lib/open-file";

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
  const { width, height } = useWindowDimensions();
  const start = items?.findIndex((item) => item.url === attachment.url) ?? -1;
  const pages = start >= 0 && items ? items : [attachment];
  const [index, setIndex] = useState(Math.max(start, 0));
  const [scrubbing, setScrubbing] = useState(false);

  // What's opened is kept on the phone, like WhatsApp's media folders.
  // (Videos download before they play, in VideoContent.)
  const current = pages[index];
  useEffect(() => {
    if (current?.kind === "image") keepOnDevice(current);
  }, [current]);

  return (
    <View style={styles.container}>
      {/* White clock and battery icons on black. */}
      <StatusBar style="light" />
      <FlatList
        style={styles.fill}
        data={pages}
        horizontal
        pagingEnabled
        // No swiping to the next page while a video's seek bar is dragged.
        scrollEnabled={!scrubbing}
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
          // A set height too: on the web a horizontal list doesn't stretch its
          // pages, so the photo would have no room.
          <View style={{ width, height }}>
            {item.kind === "video" ? (
              // Only the page on screen gets a player, so others don't play.
              i === index ? (
                <VideoContent
                  attachment={item}
                  onScrubbingChange={setScrubbing}
                />
              ) : (
                <View style={styles.placeholder}>
                  <Icon name="play" size={40} color="#FFFFFF" />
                </View>
              )
            ) : (
              <PhotoContent attachment={item} />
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
      {current && (
        <DownloadButton
          attachment={current}
          color="#FFFFFF"
          style={[styles.download, { top: insets.top + 8 }]}
        />
      )}
    </View>
  );
}

function PhotoContent({ attachment }: { attachment: Attachment }) {
  return (
    <Image
      source={useDeviceUri(attachment)}
      style={styles.fill}
      contentFit="contain"
      recyclingKey={attachment.url}
      accessibilityIgnoresInvertColors
    />
  );
}

/**
 * Like WhatsApp, a video is downloaded to the phone in full before it plays,
 * with its progress shown; leaving the page cancels the download. The web
 * streams it instead.
 */
function VideoContent({
  attachment,
  onScrubbingChange,
}: {
  attachment: Attachment;
  onScrubbingChange: (scrubbing: boolean) => void;
}) {
  const t = useStrings();
  const [uri, setUri] = useState(() =>
    savesFiles ? deviceUri(attachment) : attachment.url,
  );
  const [progress, setProgress] = useState({ written: 0, total: 0 });
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (uri) return;
    const controller = new AbortController();
    downloadToDevice(attachment, {
      signal: controller.signal,
      onProgress: (written, total) => setProgress({ written, total }),
    })
      .then(setUri)
      .catch((error) => {
        if (controller.signal.aborted) return;
        console.warn("Couldn't download the video", error);
        setFailed(true);
      });
    return () => controller.abort();
  }, [attachment, uri, attempt]);

  if (uri) {
    return <VideoPlayer uri={uri} onScrubbingChange={onScrubbingChange} />;
  }

  const { written, total } = progress;
  const fraction = total > 0 ? Math.min(written / total, 1) : 0;
  return (
    <View style={styles.placeholder}>
      {failed ? (
        <>
          <Text style={styles.downloadText}>{t.media.downloadFailed}</Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              setFailed(false);
              setAttempt((n) => n + 1);
            }}
            style={styles.retry}
          >
            <Icon name="download" size={20} color="#FFFFFF" />
            <Text style={styles.retryText}>{t.media.retry}</Text>
          </Pressable>
        </>
      ) : (
        <View
          accessible
          accessibilityRole="progressbar"
          accessibilityLabel={t.media.downloadingVideo}
          accessibilityValue={{
            min: 0,
            max: 100,
            now: Math.round(fraction * 100),
          }}
          style={styles.downloading}
        >
          <ActivityIndicator size="large" color="#FFFFFF" />
          <View style={styles.bar}>
            <View style={[styles.barFill, { width: `${fraction * 100}%` }]} />
          </View>
          <Text style={styles.downloadText}>
            {total > 0
              ? `${formatBytes(written)} / ${formatBytes(total)}`
              : t.media.downloadingVideo}
          </Text>
        </View>
      )}
    </View>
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
  downloading: { alignItems: "center", gap: 16 },
  bar: {
    width: 200,
    height: 4,
    borderRadius: 2,
    overflow: "hidden",
    backgroundColor: "rgba(255, 255, 255, 0.25)",
  },
  barFill: { height: 4, backgroundColor: "#FFFFFF" },
  downloadText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontVariant: ["tabular-nums"],
  },
  retry: {
    marginTop: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 20,
    backgroundColor: "rgba(255, 255, 255, 0.2)",
  },
  retryText: { color: "#FFFFFF", fontSize: 15, fontWeight: "600" },
  download: {
    position: "absolute",
    right: 12,
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "rgba(0, 0, 0, 0.4)",
  },
});
