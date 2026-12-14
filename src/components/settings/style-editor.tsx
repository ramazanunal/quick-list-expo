import { Image } from "expo-image";
import { Fragment, useEffect, useRef, useState } from "react";
import {
  KeyboardAvoidingView,
  Modal,
  Pressable,
  ScrollView,
  ActivityIndicator,
  StyleSheet,
  Text,
  TextInput,
  useColorScheme,
  View,
} from "react-native";

import { ColorPickerDialog } from "@/components/settings/color-picker-dialog";
import {
  autoDarkColors,
  buildCustomStyle,
  newCustomStyleId,
  type CustomStyle,
} from "@/constants/app-styles";
import { useWhatsAppColors, WhatsAppColors } from "@/constants/whatsapp";
import { ThemedSwitch } from "@/components/ui/themed-switch";
import { Icon } from "@/components/ui/icon";
import {
  discardImageFile,
  pickImageFile,
  setStyleImage,
  useStyleImages,
} from "@/lib/chat-theme";
import { useStrings } from "@/lib/i18n";

type ColorKey = "accent" | "wallpaper" | "bubble" | "bubbleText";

type StyleEditorProps = {
  visible: boolean;
  /** The style to edit, or null to create a new one. */
  editing: CustomStyle | null;
  /** Colors a new style starts from (the style in use now). */
  startFrom: Omit<CustomStyle, "id" | "name">;
  /** `hasImage`: the style has a wallpaper photo. */
  onSave: (style: CustomStyle, hasImage: boolean) => void;
  onDelete: (style: CustomStyle) => void;
  onClose: () => void;
};

/** Create or edit a custom style: a name, four colors and a live preview. */
export function StyleEditor(props: StyleEditorProps) {
  // Mount the form only while open, so it starts fresh each time.
  return (
    <Modal
      visible={props.visible}
      transparent
      animationType="fade"
      onRequestClose={props.onClose}
    >
      {props.visible && <EditorForm {...props} />}
    </Modal>
  );
}

function EditorForm({
  editing,
  startFrom,
  onSave,
  onDelete,
  onClose,
}: StyleEditorProps) {
  const colors = useWhatsAppColors();
  const t = useStrings();
  const mode = useColorScheme() === "dark" ? "dark" : "light";
  const [draft, setDraft] = useState<CustomStyle>(
    () =>
      editing ?? {
        id: newCustomStyleId(),
        name: "",
        ...startFrom,
      },
  );
  const [picking, setPicking] = useState<ColorKey | null>(null);
  // Which mode's colors are being edited (dark only once customized).
  const [tab, setTab] = useState<"light" | "dark">(
    editing?.dark && mode === "dark" ? "dark" : "light",
  );
  const editingDark = tab === "dark" && !!draft.dark;
  const palette = editingDark && draft.dark ? draft.dark : draft;

  const setColor = (key: ColorKey, color: string) =>
    setDraft((current) =>
      editingDark && current.dark
        ? { ...current, dark: { ...current.dark, [key]: color } }
        : { ...current, [key]: color },
    );

  const toggleDark = (on: boolean) => {
    if (on) {
      // Start from what dark mode would look like on its own.
      setDraft((current) => ({ ...current, dark: autoDarkColors(current) }));
      setTab("dark");
    } else {
      // Leave the key out: Firestore doesn't take undefined values.
      setDraft(({ dark: _dark, ...rest }) => rest);
      setTab("light");
    }
  };

  // The style's wallpaper photo (kept on this device only).
  const savedImage = useStyleImages()[draft.id] ?? null;
  const [image, setImage] = useState<string | null>(savedImage);
  const [loadingImage, setLoadingImage] = useState(false);
  // A newly picked photo not saved yet: deleted if the editor closes unsaved.
  const unsaved = useRef<string | null>(null);
  useEffect(
    () => () => {
      if (unsaved.current) discardImageFile(unsaved.current);
    },
    [],
  );

  const choosePhoto = () => {
    setLoadingImage(true);
    pickImageFile()
      .then((uri) => {
        if (!uri) return;
        if (unsaved.current) discardImageFile(unsaved.current);
        unsaved.current = uri;
        setImage(uri);
      })
      .catch((error) => console.warn("Couldn't pick a photo", error))
      .finally(() => setLoadingImage(false));
  };

  const removePhoto = () => {
    if (unsaved.current) discardImageFile(unsaved.current);
    unsaved.current = null;
    setImage(null);
  };

  // Preview the mode being edited, or the phone's mode if dark is automatic.
  const previewMode = draft.dark ? tab : mode;
  const look = {
    ...WhatsAppColors[previewMode],
    ...buildCustomStyle(draft)[previewMode],
  };
  const name = draft.name.trim();

  const rows: { key: ColorKey; label: string }[] = [
    { key: "accent", label: t.theme.accentColor },
    { key: "wallpaper", label: t.theme.wallpaperColor },
    { key: "bubble", label: t.theme.bubbleColor },
    { key: "bubbleText", label: t.theme.textColor },
  ];

  const save = () => {
    if (!name) return;
    setStyleImage(draft.id, image);
    unsaved.current = null;
    onSave({ ...draft, name }, image !== null);
    onClose();
  };

  return (
    <KeyboardAvoidingView style={styles.flex} behavior="padding">
      <Pressable
        accessibilityLabel={t.common.close}
        style={styles.backdrop}
        onPress={onClose}
      >
        {/* Stops taps inside the card from closing the dialog. */}
        <Pressable style={[styles.card, { backgroundColor: colors.header }]}>
          <ScrollView keyboardShouldPersistTaps="handled">
            <Text style={[styles.title, { color: colors.headerText }]}>
              {editing ? t.theme.editStyle : t.theme.newStyle}
            </Text>

            <View
              style={[styles.nameField, { borderBottomColor: colors.accent }]}
            >
              <TextInput
                autoFocus={!editing}
                accessibilityLabel={t.theme.styleName}
                placeholder={t.theme.styleName}
                placeholderTextColor={colors.subText}
                value={draft.name}
                onChangeText={(text) =>
                  setDraft((current) => ({ ...current, name: text }))
                }
                maxLength={20}
                returnKeyType="done"
                style={[styles.nameInput, { color: colors.headerText }]}
              />
            </View>

            {draft.dark && (
              <View accessibilityRole="tablist" style={styles.tabs}>
                {(["light", "dark"] as const).map((value) => {
                  const active = tab === value;
                  return (
                    <Pressable
                      key={value}
                      accessibilityRole="tab"
                      accessibilityState={{ selected: active }}
                      onPress={() => setTab(value)}
                      style={[
                        styles.tab,
                        {
                          backgroundColor: active
                            ? colors.chipSelected
                            : colors.chip,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.tabText,
                          {
                            color: active
                              ? colors.chipTextSelected
                              : colors.chipText,
                          },
                        ]}
                      >
                        {t.themeMode[value]}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            )}

            {/* What lists and the app look like with this style. */}
            <View
              accessibilityLabel={t.theme.preview}
              style={[
                styles.preview,
                { backgroundColor: look.wallpaper, borderColor: look.divider },
              ]}
            >
              {image && (
                <Image
                  source={image}
                  style={StyleSheet.absoluteFill}
                  contentFit="cover"
                  accessibilityIgnoresInvertColors
                />
              )}
              <View
                style={[styles.previewHeader, { backgroundColor: look.header }]}
              >
                <View
                  style={[styles.previewDot, { backgroundColor: look.accent }]}
                />
                <Text
                  numberOfLines={1}
                  style={[styles.previewTitle, { color: look.headerIcon }]}
                >
                  {name || t.theme.styleName}
                </Text>
              </View>
              {t.theme.previewItems.map((text) => (
                <View
                  key={text}
                  style={[
                    styles.previewBubble,
                    { backgroundColor: look.bubble },
                  ]}
                >
                  <Text style={{ color: look.bubbleText, fontSize: 14 }}>
                    {text}
                  </Text>
                </View>
              ))}
            </View>

            {rows.map(({ key, label }) => (
              <Fragment key={key}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`${label}: ${palette[key]}`}
                  onPress={() => setPicking(key)}
                  style={({ pressed }) => [
                    styles.colorRow,
                    pressed && { backgroundColor: colors.pressed },
                  ]}
                >
                  <View
                    style={[
                      styles.colorDot,
                      {
                        backgroundColor: palette[key],
                        borderColor: colors.divider,
                      },
                    ]}
                  />
                  <Text
                    style={[styles.colorLabel, { color: colors.headerText }]}
                  >
                    {label}
                  </Text>
                  <Text style={[styles.colorHex, { color: colors.subText }]}>
                    {palette[key].toUpperCase()}
                  </Text>
                </Pressable>
                {key === "wallpaper" && !editingDark && (
                  <View style={styles.photoRow}>
                    <Pressable
                      accessibilityRole="button"
                      disabled={loadingImage}
                      onPress={choosePhoto}
                      style={({ pressed }) => [
                        styles.colorRow,
                        styles.photoButton,
                        pressed && { backgroundColor: colors.pressed },
                      ]}
                    >
                      <View
                        style={[
                          styles.colorDot,
                          styles.photoThumb,
                          { borderColor: colors.divider },
                        ]}
                      >
                        {loadingImage ? (
                          <ActivityIndicator color={colors.accent} />
                        ) : image ? (
                          <Image
                            source={image}
                            style={StyleSheet.absoluteFill}
                            contentFit="cover"
                            accessibilityIgnoresInvertColors
                          />
                        ) : (
                          <Icon name="gallery" size={18} color={colors.icon} />
                        )}
                      </View>
                      <Text
                        style={[
                          styles.colorLabel,
                          { color: colors.headerText },
                        ]}
                      >
                        {image ? t.theme.changePhoto : t.theme.wallpaperPhoto}
                      </Text>
                    </Pressable>
                    {image && (
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={t.theme.removePhoto}
                        hitSlop={8}
                        onPress={removePhoto}
                      >
                        <Icon name="delete" size={22} color={colors.danger} />
                      </Pressable>
                    )}
                  </View>
                )}
              </Fragment>
            ))}
            <Text style={[styles.note, { color: colors.subText }]}>
              {image
                ? `${t.theme.photoNote} ${t.theme.darkNote}`
                : t.theme.darkNote}
            </Text>

            <View style={styles.darkRow}>
              <View style={styles.darkText}>
                <Text style={[styles.colorLabel, { color: colors.headerText }]}>
                  {t.theme.customDark}
                </Text>
                <Text style={[styles.darkHint, { color: colors.subText }]}>
                  {draft.dark ? t.theme.customDarkOn : t.theme.customDarkOff}
                </Text>
              </View>
              <ThemedSwitch
                value={!!draft.dark}
                onValueChange={toggleDark}
                accessibilityLabel={t.theme.customDark}
              />
            </View>

            <View style={styles.actions}>
              {editing && (
                <Pressable
                  accessibilityRole="button"
                  hitSlop={8}
                  onPress={() => {
                    onDelete(editing);
                    onClose();
                  }}
                  style={styles.deleteButton}
                >
                  <Text style={[styles.action, { color: colors.danger }]}>
                    {t.common.delete}
                  </Text>
                </Pressable>
              )}
              <Pressable
                accessibilityRole="button"
                hitSlop={8}
                onPress={onClose}
              >
                <Text style={[styles.action, { color: colors.accent }]}>
                  {t.common.cancel}
                </Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ disabled: !name }}
                disabled={!name}
                hitSlop={8}
                onPress={save}
              >
                <Text
                  style={[
                    styles.action,
                    { color: colors.accent },
                    !name && styles.disabled,
                  ]}
                >
                  {t.common.save}
                </Text>
              </Pressable>
            </View>
          </ScrollView>
        </Pressable>
      </Pressable>

      <ColorPickerDialog
        visible={picking !== null}
        title={rows.find((row) => row.key === picking)?.label ?? ""}
        initialColor={picking ? palette[picking] : "#000000"}
        onSave={(color) => {
          if (picking) setColor(picking, color);
        }}
        onClose={() => setPicking(null)}
      />
    </KeyboardAvoidingView>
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
    maxWidth: 420,
    maxHeight: "90%",
    borderRadius: 24,
    paddingTop: 22,
    paddingBottom: 16,
    paddingHorizontal: 24,
  },
  title: { fontSize: 20, fontWeight: "500", marginBottom: 12 },
  nameField: { borderBottomWidth: 2, marginBottom: 16 },
  nameInput: { fontSize: 16, paddingVertical: 8 },
  preview: {
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: "hidden",
    paddingBottom: 12,
    gap: 8,
    marginBottom: 8,
  },
  previewHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  previewDot: { width: 18, height: 18, borderRadius: 9 },
  previewTitle: { flex: 1, fontSize: 15, fontWeight: "600" },
  previewBubble: {
    alignSelf: "flex-end",
    marginHorizontal: 12,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    borderTopRightRadius: 2,
  },
  colorRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    paddingVertical: 10,
    marginHorizontal: -8,
    paddingHorizontal: 8,
    borderRadius: 10,
  },
  colorDot: { width: 32, height: 32, borderRadius: 16, borderWidth: 1 },
  photoRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  photoButton: { flex: 1 },
  photoThumb: {
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  },
  colorLabel: { flex: 1, fontSize: 16 },
  colorHex: { fontSize: 13, fontVariant: ["tabular-nums"] },
  tabs: { flexDirection: "row", gap: 8, marginBottom: 10 },
  tab: { paddingHorizontal: 16, paddingVertical: 7, borderRadius: 16 },
  tabText: { fontSize: 14, fontWeight: "500" },
  darkRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginTop: 16,
  },
  darkText: { flex: 1 },
  darkHint: { fontSize: 12, lineHeight: 17, marginTop: 2 },
  note: { fontSize: 12, lineHeight: 17, marginTop: 8 },
  actions: {
    flexDirection: "row",
    justifyContent: "flex-end",
    alignItems: "center",
    gap: 28,
    paddingTop: 20,
  },
  deleteButton: { marginRight: "auto" },
  action: { fontSize: 15, fontWeight: "600" },
  disabled: { opacity: 0.4 },
});
