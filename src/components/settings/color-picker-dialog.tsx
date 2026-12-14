import { useRef, useState } from "react";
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

type RGB = [number, number, number];

type ColorPickerDialogProps = {
  visible: boolean;
  title: string;
  /** Starting color as #RRGGBB. */
  initialColor: string;
  onSave: (color: string) => void;
  onClose: () => void;
};

export function toHex([r, g, b]: RGB) {
  return `#${[r, g, b]
    .map((n) => Math.round(n).toString(16).padStart(2, "0"))
    .join("")
    .toUpperCase()}`;
}

/** "#1a2b3c", "1A2B3C" or "#abc" -> RGB; null if it isn't a color. */
export function parseHex(text: string): RGB | null {
  let hex = text.trim().replace(/^#/, "");
  if (/^[0-9a-f]{3}$/i.test(hex)) {
    hex = hex
      .split("")
      .map((c) => c + c)
      .join("");
  }
  if (!/^[0-9a-f]{6}$/i.test(hex)) return null;
  const n = parseInt(hex, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** Any color: red, green and blue sliders plus a hex code field. */
export function ColorPickerDialog(props: ColorPickerDialogProps) {
  // Mount the form only while open, so it starts from initialColor each time.
  return (
    <Modal
      visible={props.visible}
      transparent
      animationType="fade"
      onRequestClose={props.onClose}
    >
      {props.visible && <PickerForm {...props} />}
    </Modal>
  );
}

function PickerForm({
  title,
  initialColor,
  onSave,
  onClose,
}: ColorPickerDialogProps) {
  const colors = useWhatsAppColors();
  const t = useStrings();
  const [rgb, setRgb] = useState<RGB>(
    () => parseHex(initialColor) ?? [0, 168, 132],
  );
  const [hexText, setHexText] = useState(() => toHex(rgb));

  const setChannel = (index: number, value: number) => {
    const next = [...rgb] as RGB;
    next[index] = value;
    setRgb(next);
    setHexText(toHex(next));
  };

  const onHexChange = (text: string) => {
    setHexText(text);
    const parsed = parseHex(text);
    if (parsed) setRgb(parsed);
  };

  const channels = [
    { label: t.theme.red, tint: (v: number): RGB => [v, rgb[1], rgb[2]] },
    { label: t.theme.green, tint: (v: number): RGB => [rgb[0], v, rgb[2]] },
    { label: t.theme.blue, tint: (v: number): RGB => [rgb[0], rgb[1], v] },
  ];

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

          <View style={styles.top}>
            <View
              accessibilityLabel={t.theme.preview}
              style={[
                styles.preview,
                { backgroundColor: toHex(rgb), borderColor: colors.divider },
              ]}
            />
            <View
              style={[styles.hexField, { borderBottomColor: colors.accent }]}
            >
              <TextInput
                accessibilityLabel={t.theme.hexCode}
                value={hexText}
                onChangeText={onHexChange}
                autoCapitalize="characters"
                autoCorrect={false}
                maxLength={7}
                style={[styles.hexInput, { color: colors.headerText }]}
              />
            </View>
          </View>

          {channels.map((channel, index) => (
            <ChannelSlider
              key={channel.label}
              label={channel.label}
              value={rgb[index]}
              tint={channel.tint}
              onChange={(value) => setChannel(index, value)}
            />
          ))}

          <View style={styles.actions}>
            <Pressable accessibilityRole="button" hitSlop={8} onPress={onClose}>
              <Text style={[styles.action, { color: colors.accent }]}>
                {t.common.cancel}
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              hitSlop={8}
              onPress={() => {
                onSave(toHex(rgb));
                onClose();
              }}
            >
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

/** Steps drawn in a track: shows what the color becomes along it. */
const TRACK_STEPS = 24;
const THUMB = 26;

/** 0–255 slider whose track shows the resulting colors. */
function ChannelSlider({
  label,
  value,
  tint,
  onChange,
}: {
  label: string;
  value: number;
  tint: (value: number) => RGB;
  onChange: (value: number) => void;
}) {
  const colors = useWhatsAppColors();
  const [width, setWidth] = useState(0);

  // Where the track starts on screen, found when a drag begins.
  const trackLeft = useRef(0);
  const valueAt = (pageX: number) =>
    width <= 0
      ? value
      : Math.round(
          Math.min(Math.max((pageX - trackLeft.current) / width, 0), 1) * 255,
        );

  const step = (by: number) => onChange(Math.min(Math.max(value + by, 0), 255));

  return (
    <View style={styles.channel}>
      <View style={styles.channelHeader}>
        <Text style={[styles.channelLabel, { color: colors.subText }]}>
          {label}
        </Text>
        <Text style={[styles.channelValue, { color: colors.headerText }]}>
          {value}
        </Text>
      </View>
      <View
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={label}
        accessibilityValue={{ min: 0, max: 255, now: value }}
        accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
        onAccessibilityAction={(event) =>
          step(event.nativeEvent.actionName === "increment" ? 15 : -15)
        }
        onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
        style={styles.touchArea}
        onStartShouldSetResponder={() => true}
        onMoveShouldSetResponder={() => true}
        // Keep the drag even if the finger wanders up or down.
        onResponderTerminationRequest={() => false}
        onResponderGrant={(event) => {
          const { pageX, locationX } = event.nativeEvent;
          trackLeft.current = pageX - locationX;
          onChange(valueAt(pageX));
        }}
        onResponderMove={(event) => onChange(valueAt(event.nativeEvent.pageX))}
      >
        <View
          pointerEvents="none"
          style={[styles.track, { borderColor: colors.divider }]}
        >
          {Array.from({ length: TRACK_STEPS }, (_, i) => (
            <View
              key={i}
              style={[
                styles.trackStep,
                {
                  backgroundColor: toHex(tint((i / (TRACK_STEPS - 1)) * 255)),
                },
              ]}
            />
          ))}
        </View>
        <View
          pointerEvents="none"
          style={[
            styles.thumb,
            {
              left: (value / 255) * width - THUMB / 2,
              backgroundColor: toHex(tint(value)),
            },
          ]}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.45)",
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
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
  top: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
    marginBottom: 12,
  },
  preview: {
    width: 56,
    height: 56,
    borderRadius: 28,
    borderWidth: 1,
  },
  hexField: { flex: 1, borderBottomWidth: 2 },
  hexInput: {
    fontSize: 18,
    paddingVertical: 6,
    fontVariant: ["tabular-nums"],
  },
  channel: { marginTop: 10 },
  channelHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  channelLabel: { fontSize: 13, fontWeight: "500" },
  channelValue: { fontSize: 13, fontVariant: ["tabular-nums"] },
  touchArea: { height: 36, justifyContent: "center" },
  track: {
    height: 12,
    borderRadius: 6,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: "hidden",
    flexDirection: "row",
  },
  trackStep: { flex: 1 },
  thumb: {
    position: "absolute",
    width: THUMB,
    height: THUMB,
    borderRadius: THUMB / 2,
    borderWidth: 3,
    borderColor: "#FFFFFF",
    elevation: 3,
    shadowColor: "#000",
    shadowOpacity: 0.3,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 1 },
  },
  actions: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 28,
    paddingTop: 20,
  },
  action: { fontSize: 15, fontWeight: "600" },
});
