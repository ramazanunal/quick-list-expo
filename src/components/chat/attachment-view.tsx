import { useAudioPlayer, useAudioPlayerStatus } from "expo-audio";
import { Image } from "expo-image";
import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { DownloadButton } from "@/components/chat/download-button";
import { VideoThumbnailView } from "@/components/chat/video-thumbnail";
import { Icon } from "@/components/ui/icon";
import { useWhatsAppColors } from "@/constants/whatsapp";
import { useChatColors } from "@/lib/chat-theme";
import type { Attachment } from "@/data/todo-lists";
import { Alert } from "@/lib/alert";
import { formatBytes, formatDuration } from "@/lib/attachments";
import { useStrings } from "@/lib/i18n";
import {
  deviceUri,
  keepOnDevice,
  openAttachment,
  useDeviceUri,
} from "@/lib/open-file";

/** Width of media inside a bubble, like WhatsApp's fixed-size photos. */
export const MEDIA_WIDTH = 250;

type AttachmentViewProps = {
  attachment: Attachment;
  /** While selecting items, taps select instead of opening. */
  disabled: boolean;
  onOpenMedia: (attachment: Attachment) => void;
  onLongPress: () => void;
};

export function AttachmentView(props: AttachmentViewProps) {
  switch (props.attachment.kind) {
    case "image":
    case "video":
      return <MediaPreview {...props} />;
    case "audio":
      return <AudioAttachment {...props} />;
    default:
      return <FileAttachment {...props} />;
  }
}

/** Photo or video tile; tapping it opens the full-screen viewer. */
function MediaPreview({
  attachment,
  disabled,
  onOpenMedia,
  onLongPress,
}: AttachmentViewProps) {
  const { width = 4, height = 3 } = attachment;
  // Keep tall photos from taking over the screen, like WhatsApp.
  const aspectRatio = Math.max(width / height, 0.6);
  const isVideo = attachment.kind === "video";
  const t = useStrings();
  const source = useDeviceUri(attachment);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={isVideo ? t.media.playVideo : t.media.openPhoto}
      disabled={disabled}
      onPress={() => onOpenMedia(attachment)}
      onLongPress={onLongPress}
      delayLongPress={300}
      style={[styles.media, { aspectRatio }]}
    >
      {isVideo ? (
        <View style={[StyleSheet.absoluteFill, styles.videoBackground]}>
          <VideoThumbnailView attachment={attachment} />
        </View>
      ) : (
        <Image
          source={source}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          transition={150}
          accessibilityIgnoresInvertColors
        />
      )}
      {isVideo && (
        <>
          <View style={styles.playCircle}>
            <Icon name="play" size={30} color="#FFFFFF" />
          </View>
          {/* A soft dark fade so the duration reads on bright videos. */}
          <View pointerEvents="none" style={styles.videoShade} />
          <View style={styles.videoMeta}>
            <Icon name="video" size={16} color="#FFFFFF" />
            {attachment.durationMs ? (
              <Text style={styles.videoMetaText}>
                {formatDuration(attachment.durationMs)}
              </Text>
            ) : null}
          </View>
        </>
      )}
    </Pressable>
  );
}

const SPEEDS = [1, 1.5, 2];

/**
 * Voice note or audio file, like WhatsApp's: play/pause, a progress bar you
 * can tap to jump, the time, and a playback speed pill.
 */
function AudioAttachment({ attachment, disabled }: AttachmentViewProps) {
  const colors = useWhatsAppColors();
  const t = useStrings();
  const chat = useChatColors();
  // Load the audio only when first played, so long lists stay light.
  const player = useAudioPlayer(null, { updateInterval: 100 });
  const status = useAudioPlayerStatus(player);
  const loadedUrl = useRef<string | null>(null);
  const [speed, setSpeed] = useState(1);
  const [trackWidth, setTrackWidth] = useState(0);

  useEffect(() => {
    if (status.didJustFinish) {
      player.pause();
      player.seekTo(0).catch(() => {});
    }
  }, [status.didJustFinish, player]);

  /**
   * Loads the file on first use, from the phone if it's saved there (and
   * saves it for next time); the speed is reapplied after loading.
   */
  const load = () => {
    if (loadedUrl.current === attachment.url) return;
    const saved = deviceUri(attachment);
    player.replace({ uri: saved ?? attachment.url });
    player.setPlaybackRate(speed, "high");
    loadedUrl.current = attachment.url;
    if (!saved) keepOnDevice(attachment);
  };

  const toggle = () => {
    if (status.playing) {
      player.pause();
      return;
    }
    load();
    player.play();
  };

  const changeSpeed = () => {
    const next = SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length];
    setSpeed(next);
    if (loadedUrl.current) player.setPlaybackRate(next, "high");
  };

  const durationMs =
    status.duration > 0 ? status.duration * 1000 : (attachment.durationMs ?? 0);
  const progress =
    durationMs > 0 ? Math.min((status.currentTime * 1000) / durationMs, 1) : 0;
  const started = status.playing || status.currentTime > 0;

  const seek = (x: number) => {
    if (!trackWidth || !durationMs) return;
    load();
    const ratio = Math.min(Math.max(x / trackWidth, 0), 1);
    player.seekTo((ratio * durationMs) / 1000).catch(() => {});
  };

  return (
    <View style={styles.audio}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={status.playing ? t.media.pause : t.media.play}
        disabled={disabled}
        hitSlop={8}
        onPress={toggle}
        style={styles.playButton}
      >
        {status.isBuffering && status.playing ? (
          <ActivityIndicator color={colors.subText} />
        ) : (
          <Icon
            name={status.playing ? "pause" : "play"}
            size={32}
            color={colors.icon}
          />
        )}
      </Pressable>

      <View style={styles.audioBody}>
        {!attachment.voice && (
          <Text
            numberOfLines={1}
            style={[styles.audioName, { color: chat.bubbleText }]}
          >
            {attachment.name}
          </Text>
        )}
        <Pressable
          accessibilityRole="adjustable"
          accessibilityLabel={t.media.position}
          accessibilityValue={{
            min: 0,
            max: 100,
            now: Math.round(progress * 100),
          }}
          disabled={disabled}
          onLayout={(event) => setTrackWidth(event.nativeEvent.layout.width)}
          onPress={(event) => seek(event.nativeEvent.locationX)}
          style={styles.trackArea}
        >
          <View style={[styles.track, { backgroundColor: colors.divider }]}>
            <View
              style={[
                styles.trackFill,
                { backgroundColor: colors.accent, width: `${progress * 100}%` },
              ]}
            />
          </View>
          <View
            pointerEvents="none"
            style={[
              styles.thumb,
              {
                backgroundColor: colors.accent,
                left: Math.max(progress * trackWidth - 6, 0),
              },
            ]}
          />
        </Pressable>
        <Text style={[styles.audioTime, { color: colors.subText }]}>
          {formatDuration(started ? status.currentTime * 1000 : durationMs)}
        </Text>
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t.media.speed(speed)}
        accessibilityHint={t.media.speedHint}
        disabled={disabled}
        hitSlop={8}
        onPress={changeSpeed}
        style={[
          styles.speed,
          {
            backgroundColor: speed === 1 ? colors.linkCard : colors.accent,
          },
        ]}
      >
        <Text
          style={[
            styles.speedText,
            { color: speed === 1 ? colors.subText : colors.badgeText },
          ]}
        >
          {speed}×
        </Text>
      </Pressable>
    </View>
  );
}

/**
 * Document card: icon, name and size. Tapping it downloads the file to the
 * phone (the first time) and opens it in another app.
 */
function FileAttachment({
  attachment,
  disabled,
  onLongPress,
}: AttachmentViewProps) {
  const colors = useWhatsAppColors();
  const t = useStrings();
  const chat = useChatColors();
  const extension = attachment.name.split(".").pop()?.toUpperCase() ?? "";
  const [opening, setOpening] = useState(false);

  const open = () => {
    setOpening(true);
    openAttachment(attachment)
      .catch((error) => {
        console.warn("Couldn't open the file", error);
        Alert.alert(t.media.openFailed, t.common.tryAgain);
      })
      .finally(() => setOpening(false));
  };

  return (
    <View style={[styles.file, { backgroundColor: colors.linkCard }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t.media.open(attachment.name)}
        accessibilityState={{ busy: opening }}
        disabled={disabled || opening}
        onPress={open}
        onLongPress={onLongPress}
        delayLongPress={300}
        style={styles.fileOpen}
      >
        <View style={[styles.fileIcon, { backgroundColor: "#7F66FF" }]}>
          {opening ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Icon name="file" size={22} color="#FFFFFF" />
          )}
        </View>
        <View style={styles.fileText}>
          <Text
            numberOfLines={2}
            style={[styles.fileName, { color: chat.bubbleText }]}
          >
            {attachment.name}
          </Text>
          <Text style={[styles.fileMeta, { color: colors.subText }]}>
            {[formatBytes(attachment.size), extension]
              .filter(Boolean)
              .join(" · ")}
          </Text>
        </View>
      </Pressable>
      {/* Beside the card's button, not inside it: no nested buttons. */}
      <DownloadButton
        attachment={attachment}
        color={colors.subText}
        disabled={disabled}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  media: {
    width: MEDIA_WIDTH,
    borderRadius: 8,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  },
  videoBackground: { backgroundColor: "#1F2C34" },
  playCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: "rgba(0, 0, 0, 0.45)",
    alignItems: "center",
    justifyContent: "center",
  },
  videoShade: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    height: 56,
    experimental_backgroundImage:
      "linear-gradient(to top, rgba(0,0,0,0.55), rgba(0,0,0,0))",
  },
  videoMeta: {
    position: "absolute",
    left: 8,
    bottom: 6,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  videoMetaText: { color: "#FFFFFF", fontSize: 12, fontWeight: "500" },
  audio: {
    width: MEDIA_WIDTH,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 6,
    paddingHorizontal: 4,
  },
  playButton: {
    width: 36,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  audioBody: { flex: 1, minWidth: 0 },
  audioName: { fontSize: 14, marginBottom: 2 },
  trackArea: { height: 20, justifyContent: "center" },
  track: { height: 3, borderRadius: 2, overflow: "hidden" },
  trackFill: { height: 3 },
  thumb: {
    position: "absolute",
    width: 12,
    height: 12,
    borderRadius: 6,
  },
  audioTime: { fontSize: 11, fontVariant: ["tabular-nums"] },
  speed: {
    minWidth: 40,
    height: 26,
    paddingHorizontal: 8,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
  },
  speedText: { fontSize: 13, fontWeight: "700" },
  file: {
    width: MEDIA_WIDTH,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    padding: 10,
    borderRadius: 8,
  },
  fileOpen: {
    flex: 1,
    minWidth: 0,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  fileIcon: {
    width: 40,
    height: 40,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  fileText: { flex: 1, minWidth: 0 },
  fileName: { fontSize: 15 },
  fileMeta: { fontSize: 12, marginTop: 2 },
});
