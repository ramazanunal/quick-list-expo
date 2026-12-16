import { Image } from "expo-image";
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import {
  KeyboardAvoidingView,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import { useVerifyEmail } from "@/components/auth/verify-email";
import {
  Footnote,
  PrimaryButton,
  SettingRow,
  SettingsPage,
  settingsStyles,
} from "@/components/settings/settings-ui";
import { ThemedSwitch } from "@/components/ui/themed-switch";
import { Icon } from "@/components/ui/icon";
import { useWhatsAppColors } from "@/constants/whatsapp";
import { Alert } from "@/lib/alert";
import {
  deviceInfoText,
  FEEDBACK_KINDS,
  FEEDBACK_MAX_LENGTH,
  MAX_SCREENSHOTS,
  sendFeedback,
  type FeedbackKind,
} from "@/lib/feedback";
import { pickPhotos, type PickedFile } from "@/lib/attachments";
import { useStrings } from "@/lib/i18n";

/** Form for sending an idea, a problem report or a question. */
export default function FeedbackScreen() {
  const colors = useWhatsAppColors();
  const t = useStrings();
  const params = useLocalSearchParams<{ kind?: string }>();
  const [kind, setKind] = useState<FeedbackKind>(
    FEEDBACK_KINDS.find((k) => k === params.kind) ?? "idea",
  );
  const [message, setMessage] = useState("");
  const [includeInfo, setIncludeInfo] = useState(true);
  const [busy, setBusy] = useState(false);
  const { requireVerified } = useVerifyEmail();
  const [screenshots, setScreenshots] = useState<PickedFile[]>([]);

  const canSend = message.trim().length > 0;
  // Screenshots belong to problem reports; other kinds don't send them.
  const withScreenshots = kind === "problem";

  const addScreenshots = async () => {
    if (!requireVerified()) return;
    try {
      const picked = await pickPhotos(MAX_SCREENSHOTS - screenshots.length);
      setScreenshots((current) =>
        [...current, ...picked].slice(0, MAX_SCREENSHOTS),
      );
    } catch {
      Alert.alert(t.feedback.screenshotFailed, t.common.tryAgain);
    }
  };

  const send = async () => {
    if (!canSend || busy) return;
    setBusy(true);
    try {
      await sendFeedback(
        kind,
        message,
        includeInfo,
        withScreenshots ? screenshots : [],
      );
      Alert.alert(t.feedback.sent, t.feedback.sentMessage);
      router.back();
    } catch {
      Alert.alert(t.feedback.failed, t.common.tryAgain);
      setBusy(false);
    }
  };

  return (
    <SettingsPage title={t.feedback.title} scroll={false}>
      <KeyboardAvoidingView style={styles.flex} behavior="padding">
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
        >
          <View style={settingsStyles.form}>
            <Text style={[styles.label, { color: colors.subText }]}>
              {t.feedback.kind}
            </Text>
            <View accessibilityRole="radiogroup" style={styles.chips}>
              {FEEDBACK_KINDS.map((k) => {
                const selected = k === kind;
                return (
                  <Pressable
                    key={k}
                    accessibilityRole="radio"
                    accessibilityState={{ selected }}
                    onPress={() => setKind(k)}
                    style={[
                      styles.chip,
                      {
                        backgroundColor: selected
                          ? colors.chipSelected
                          : colors.chip,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        {
                          color: selected
                            ? colors.chipTextSelected
                            : colors.chipText,
                        },
                      ]}
                    >
                      {t.feedback.kinds[k]}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <View
              style={[
                styles.field,
                { backgroundColor: colors.input, borderColor: colors.divider },
              ]}
            >
              <TextInput
                multiline
                autoFocus
                accessibilityLabel={t.feedback.title}
                placeholder={t.feedback.placeholders[kind]}
                placeholderTextColor={colors.subText}
                value={message}
                onChangeText={setMessage}
                maxLength={FEEDBACK_MAX_LENGTH}
                textAlignVertical="top"
                style={[styles.input, { color: colors.headerText }]}
              />
              <Text style={[styles.counter, { color: colors.subText }]}>
                {FEEDBACK_MAX_LENGTH - message.length}
              </Text>
            </View>

            {withScreenshots && (
              <>
                <Text
                  style={[
                    styles.label,
                    styles.screenshotsLabel,
                    { color: colors.subText },
                  ]}
                >
                  {t.feedback.screenshots} · {t.feedback.screenshotsHint}
                </Text>
                <View style={styles.screenshots}>
                  {screenshots.map((shot, index) => (
                    <View key={shot.uri} style={styles.thumb}>
                      <Image
                        source={{ uri: shot.uri }}
                        contentFit="cover"
                        accessibilityLabel={`${t.feedback.screenshots} ${index + 1}`}
                        style={[
                          styles.thumbImage,
                          { backgroundColor: colors.chip },
                        ]}
                      />
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={t.feedback.removeScreenshot}
                        hitSlop={8}
                        disabled={busy}
                        onPress={() =>
                          setScreenshots((current) =>
                            current.filter((s) => s.uri !== shot.uri),
                          )
                        }
                        style={styles.thumbRemove}
                      >
                        <Icon name="close" size={16} color="#FFFFFF" />
                      </Pressable>
                    </View>
                  ))}
                  {screenshots.length < MAX_SCREENSHOTS && (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={t.feedback.addScreenshot}
                      disabled={busy}
                      onPress={addScreenshots}
                      style={({ pressed }) => [
                        styles.thumb,
                        styles.addThumb,
                        { borderColor: colors.subText },
                        pressed && { backgroundColor: colors.pressed },
                      ]}
                    >
                      <Icon name="add" color={colors.subText} />
                      <Text
                        style={[styles.addText, { color: colors.subText }]}
                        numberOfLines={2}
                      >
                        {t.feedback.addScreenshot}
                      </Text>
                    </Pressable>
                  )}
                </View>
              </>
            )}
          </View>

          <SettingRow
            title={t.feedback.includeInfo}
            subtitle={deviceInfoText()}
            trailing={
              <ThemedSwitch
                value={includeInfo}
                onValueChange={setIncludeInfo}
                accessibilityLabel={t.feedback.includeInfo}
                accessibilityHint={t.feedback.includeInfoHint}
              />
            }
          />
          <Footnote>{t.feedback.privacy}</Footnote>

          <View style={settingsStyles.form}>
            <PrimaryButton
              title={t.feedback.send}
              onPress={send}
              disabled={!canSend}
              busy={busy}
            />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SettingsPage>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingBottom: 32 },
  label: { fontSize: 14, marginBottom: 8 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 16 },
  chip: { borderRadius: 16, paddingHorizontal: 14, paddingVertical: 8 },
  chipText: { fontSize: 14, fontWeight: "500" },
  field: {
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 12,
    paddingTop: 10,
    paddingBottom: 6,
  },
  input: { minHeight: 140, fontSize: 16, lineHeight: 22 },
  counter: { alignSelf: "flex-end", fontSize: 12 },
  screenshotsLabel: { marginTop: 16 },
  screenshots: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  thumb: { width: 90, height: 160, borderRadius: 10, overflow: "hidden" },
  thumbImage: { width: "100%", height: "100%" },
  thumbRemove: {
    position: "absolute",
    top: 4,
    right: 4,
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(0, 0, 0, 0.6)",
  },
  addThumb: {
    borderWidth: 1.5,
    borderStyle: "dashed",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    padding: 8,
  },
  addText: { fontSize: 12, textAlign: "center" },
});
