import { useEvent, useEventListener } from "expo";
import {
  useVideoPlayer,
  VideoView,
  type VideoPlayer as Player,
} from "expo-video";
import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
  type GestureResponderEvent,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Icon, type IconName } from "@/components/ui/icon";
import { formatDuration } from "@/lib/attachments";
import { useStrings } from "@/lib/i18n";

/** How long the controls stay up while a video plays untouched. */
const HIDE_AFTER_MS = 3000;
const SKIP_SECONDS = 10;

type VideoPlayerProps = {
  uri: string;
  /** Dragging the seek bar; the viewer stops swiping between pages meanwhile. */
  onScrubbingChange?: (scrubbing: boolean) => void;
};

/**
 * Full-screen video with its own modern controls, the same on every phone:
 * a large play button with 10-second skips around it, and a bottom bar with
 * the time, a draggable seek bar, mute and full screen. Tapping the video
 * shows or hides them; they hide by themselves while it plays.
 */
export function VideoPlayer({ uri, onScrubbingChange }: VideoPlayerProps) {
  const t = useStrings();
  const insets = useSafeAreaInsets();
  const view = useRef<VideoView>(null);
  const player = useVideoPlayer(uri, (p) => {
    p.timeUpdateEventInterval = 0.25;
    p.play();
  });

  const { isPlaying } = useEvent(player, "playingChange", {
    isPlaying: player.playing,
  });
  const { status } = useEvent(player, "statusChange", {
    status: player.status,
  });
  const { currentTime } = useEvent(player, "timeUpdate", {
    currentTime: player.currentTime,
    bufferedPosition: player.bufferedPosition,
    currentLiveTimestamp: null,
    currentOffsetFromLive: null,
  });
  const { muted } = useEvent(player, "mutedChange", { muted: player.muted });
  const [loadedDuration, setDuration] = useState(player.duration);
  // Browsers learn the length after the load event; it's read again on each
  // time update (which re-renders) until it's known.
  const duration = loadedDuration > 0 ? loadedDuration : player.duration || 0;
  const [ended, setEnded] = useState(false);
  const [visible, setVisible] = useState(true);
  /** Where the seek bar is being dragged to, as a fraction; null when not. */
  const [scrub, setScrub] = useState<number | null>(null);
  const [trackWidth, setTrackWidth] = useState(0);

  useEventListener(player, "sourceLoad", (event) =>
    setDuration(event.duration),
  );
  useEventListener(player, "playToEnd", () => {
    setEnded(true);
    setVisible(true);
  });

  // Hide the controls a moment after the video starts playing untouched.
  const [touchedAt, setTouchedAt] = useState(0);
  useEffect(() => {
    if (!visible || !isPlaying || scrub !== null) return;
    const timer = setTimeout(() => setVisible(false), HIDE_AFTER_MS);
    return () => clearTimeout(timer);
  }, [visible, isPlaying, scrub, touchedAt]);
  /** Any use of the controls keeps them up for a while longer. */
  const touched = () => setTouchedAt(Date.now());

  const togglePlay = () => {
    touched();
    if (ended) {
      setEnded(false);
      player.replay();
      player.play();
    } else if (isPlaying) {
      player.pause();
    } else {
      player.play();
    }
  };

  const skip = (seconds: number) => {
    touched();
    setEnded(false);
    player.seekBy(seconds);
  };

  // ---- Seek bar: tap or drag anywhere on it --------------------------------
  const fractionAt = (event: GestureResponderEvent) =>
    trackWidth > 0
      ? Math.min(Math.max(event.nativeEvent.locationX / trackWidth, 0), 1)
      : 0;
  const startScrub = (event: GestureResponderEvent) => {
    onScrubbingChange?.(true);
    setScrub(fractionAt(event));
  };
  const endScrub = (event: GestureResponderEvent) => {
    const fraction = fractionAt(event);
    if (duration > 0) seekTo(player, fraction * duration);
    setEnded(false);
    setScrub(null);
    touched();
    onScrubbingChange?.(false);
  };

  const shownTime = scrub !== null ? scrub * duration : currentTime;
  const progress =
    scrub ?? (duration > 0 ? Math.min(currentTime / duration, 1) : 0);
  const loading = status === "loading" || status === "idle";

  return (
    <View style={styles.container}>
      <VideoView
        ref={view}
        player={player}
        style={styles.video}
        contentFit="contain"
        nativeControls={false}
        fullscreenOptions={{ enable: true }}
      />

      {/* Tapping the picture shows or hides the controls. */}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={isPlaying ? t.media.pause : t.media.play}
        onPress={() => {
          setVisible((shown) => !shown);
          touched();
        }}
        style={StyleSheet.absoluteFill}
      />

      {loading && !visible && (
        <View pointerEvents="none" style={styles.center}>
          <ActivityIndicator size="large" color="#FFFFFF" />
        </View>
      )}

      {visible && (
        <>
          <View pointerEvents="box-none" style={styles.center}>
            <View style={styles.centerRow}>
              <RoundButton
                icon="back10"
                label={t.media.back10}
                onPress={() => skip(-SKIP_SECONDS)}
              />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={
                  ended
                    ? t.media.replay
                    : isPlaying
                      ? t.media.pause
                      : t.media.play
                }
                onPress={togglePlay}
                style={({ pressed }) => [
                  styles.playButton,
                  pressed && styles.pressed,
                ]}
              >
                {loading ? (
                  <ActivityIndicator size="large" color="#FFFFFF" />
                ) : (
                  <Icon
                    name={ended ? "replay" : isPlaying ? "pause" : "play"}
                    size={44}
                    color="#FFFFFF"
                  />
                )}
              </Pressable>
              <RoundButton
                icon="forward10"
                label={t.media.forward10}
                onPress={() => skip(SKIP_SECONDS)}
              />
            </View>
          </View>

          <View
            style={[styles.bottomBar, { paddingBottom: insets.bottom + 16 }]}
          >
            <View
              accessible
              accessibilityRole="adjustable"
              accessibilityLabel={t.media.position}
              accessibilityValue={{
                min: 0,
                max: 100,
                now: Math.round(progress * 100),
              }}
              onLayout={(event) =>
                setTrackWidth(event.nativeEvent.layout.width)
              }
              onStartShouldSetResponder={() => true}
              onResponderTerminationRequest={() => false}
              onResponderGrant={startScrub}
              onResponderMove={(event) => setScrub(fractionAt(event))}
              onResponderRelease={endScrub}
              onResponderTerminate={endScrub}
              style={styles.trackArea}
            >
              <View style={styles.track}>
                <View
                  style={[styles.trackFill, { width: `${progress * 100}%` }]}
                />
              </View>
              <View
                pointerEvents="none"
                style={[
                  styles.thumb,
                  scrub !== null && styles.thumbActive,
                  { left: progress * trackWidth - (scrub !== null ? 9 : 7) },
                ]}
              />
            </View>

            <View style={styles.barRow}>
              <Text style={styles.time}>
                {formatDuration(shownTime * 1000)}
                <Text style={styles.timeTotal}>
                  {"  /  "}
                  {formatDuration(duration * 1000)}
                </Text>
              </Text>
              <View style={styles.barButtons}>
                <SmallButton
                  icon={muted ? "muted" : "sound"}
                  label={muted ? t.media.unmute : t.media.mute}
                  onPress={() => {
                    touched();
                    setMuted(player, !muted);
                  }}
                />
                <SmallButton
                  icon="fullscreen"
                  label={t.media.fullscreen}
                  onPress={() => {
                    touched();
                    view.current?.enterFullscreen().catch(() => {});
                  }}
                />
              </View>
            </View>
          </View>
        </>
      )}
    </View>
  );
}

// The player is a native object, changed by setting its properties; kept
// out of the component so React doesn't take it for state being mutated.
function seekTo(player: Player, seconds: number) {
  player.currentTime = seconds;
}
function setMuted(player: Player, muted: boolean) {
  player.muted = muted;
}

type ButtonProps = { icon: IconName; label: string; onPress: () => void };

function RoundButton({ icon, label, onPress }: ButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={8}
      onPress={onPress}
      style={({ pressed }) => [styles.roundButton, pressed && styles.pressed]}
    >
      <Icon name={icon} size={30} color="#FFFFFF" />
    </Pressable>
  );
}

function SmallButton({ icon, label, onPress }: ButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={8}
      onPress={onPress}
      style={({ pressed }) => [styles.smallButton, pressed && styles.pressed]}
    >
      <Icon name={icon} size={24} color="#FFFFFF" />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#000000" },
  // A set size, not just edges: on the web the video element otherwise keeps
  // its own size from the top-left corner instead of fitting the screen.
  video: {
    position: "absolute",
    top: 0,
    left: 0,
    width: "100%",
    height: "100%",
  },
  center: {
    ...StyleSheet.absoluteFill,
    alignItems: "center",
    justifyContent: "center",
  },
  centerRow: { flexDirection: "row", alignItems: "center", gap: 36 },
  playButton: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: "rgba(0, 0, 0, 0.45)",
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(255, 255, 255, 0.35)",
    alignItems: "center",
    justifyContent: "center",
  },
  roundButton: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: "rgba(0, 0, 0, 0.35)",
    alignItems: "center",
    justifyContent: "center",
  },
  pressed: { opacity: 0.6, transform: [{ scale: 0.94 }] },
  bottomBar: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 20,
    paddingTop: 28,
    // A soft dark band so the controls read on bright videos.
    experimental_backgroundImage:
      "linear-gradient(to top, rgba(0,0,0,0.75), rgba(0,0,0,0))",
  },
  trackArea: { height: 28, justifyContent: "center" },
  track: {
    height: 4,
    borderRadius: 2,
    overflow: "hidden",
    backgroundColor: "rgba(255, 255, 255, 0.3)",
  },
  trackFill: { height: 4, backgroundColor: "#FFFFFF" },
  thumb: {
    position: "absolute",
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: "#FFFFFF",
  },
  thumbActive: { width: 18, height: 18, borderRadius: 9 },
  barRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  time: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "600",
    fontVariant: ["tabular-nums"],
  },
  timeTotal: { color: "rgba(255, 255, 255, 0.7)", fontWeight: "400" },
  barButtons: { flexDirection: "row", gap: 4 },
  smallButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
});
