import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
  useAudioRecorderState,
} from "expo-audio";
import { useEffect, useRef } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { Icon } from "@/components/ui/icon";
import { useWhatsAppColors } from "@/constants/whatsapp";
import { formatDuration, type PickedFile } from "@/lib/attachments";
import { getStrings, useStrings } from "@/lib/i18n";

/** Voice notes shorter than this are treated as accidental taps. */
const MIN_DURATION_MS = 700;

type VoiceRecorderBarProps = {
  onSend: (file: PickedFile) => void;
  onCancel: () => void;
  onError: (message: string) => void;
};

/**
 * Replaces the input bar while recording a voice note. Recording starts as
 * soon as the bar appears; Send stops it and hands over the file.
 */
export function VoiceRecorderBar({
  onSend,
  onCancel,
  onError,
}: VoiceRecorderBarProps) {
  const colors = useWhatsAppColors();
  const t = useStrings();
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const state = useAudioRecorderState(recorder, 200);
  const finished = useRef(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const permission = await requestRecordingPermissionsAsync();
      if (!permission.granted) {
        onError(getStrings().permissions.microphone);
        return;
      }
      await setAudioModeAsync({
        allowsRecording: true,
        playsInSilentMode: true,
      });
      if (cancelled) return;
      await recorder.prepareToRecordAsync();
      if (cancelled) return;
      recorder.record();
    })().catch((error) => {
      console.warn("Recording failed", error);
      onError(getStrings().media.recordFailed);
    });

    return () => {
      cancelled = true;
      // Leaving the screen mid-recording discards the recording.
      if (!finished.current && recorder.isRecording) {
        recorder.stop().catch(() => {});
      }
      setAudioModeAsync({ allowsRecording: false }).catch(() => {});
    };
    // Runs once when the bar appears; the callbacks are only used on errors.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recorder]);

  const stop = async () => {
    finished.current = true;
    const durationMs = state.durationMillis;
    await recorder.stop();
    await setAudioModeAsync({ allowsRecording: false });
    return { uri: recorder.uri, durationMs };
  };

  const send = async () => {
    try {
      const { uri, durationMs } = await stop();
      if (!uri || durationMs < MIN_DURATION_MS) {
        onCancel();
        return;
      }
      onSend({
        kind: "audio",
        voice: true,
        uri,
        name: `voice-${Date.now()}.m4a`,
        size: 0,
        mimeType: "audio/mp4",
        durationMs,
      });
    } catch (error) {
      console.warn("Stopping recording failed", error);
      onError(getStrings().media.saveVoiceFailed);
    }
  };

  const cancel = () => {
    stop().catch(() => {});
    onCancel();
  };

  return (
    <View style={styles.bar}>
      <View style={[styles.pill, { backgroundColor: colors.input }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t.media.cancelRecording}
          hitSlop={8}
          onPress={cancel}
          style={styles.trash}
        >
          <Icon name="delete" size={24} color={colors.danger} />
        </Pressable>
        <View style={[styles.dot, { backgroundColor: colors.danger }]} />
        <Text
          accessibilityLabel={t.media.recordingLabel(
            formatDuration(state.durationMillis),
          )}
          style={[styles.timer, { color: colors.headerText }]}
        >
          {formatDuration(state.durationMillis)}
        </Text>
        <Text style={[styles.hint, { color: colors.subText }]}>
          {t.media.recording}
        </Text>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t.media.sendVoice}
        onPress={send}
        style={({ pressed }) => [
          styles.send,
          { backgroundColor: colors.accent },
          pressed && styles.pressed,
        ]}
      >
        <Icon name="send" size={22} color="#FFFFFF" style={styles.sendIcon} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 6,
    paddingVertical: 6,
  },
  pill: {
    flex: 1,
    height: 46,
    borderRadius: 23,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    gap: 10,
  },
  trash: { padding: 2 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  timer: { fontSize: 16, fontVariant: ["tabular-nums"] },
  hint: { fontSize: 14, marginLeft: "auto", marginRight: 6 },
  send: {
    width: 46,
    height: 46,
    borderRadius: 23,
    marginLeft: 6,
    alignItems: "center",
    justifyContent: "center",
  },
  sendIcon: { marginLeft: 2 },
  pressed: { opacity: 0.7 },
});
