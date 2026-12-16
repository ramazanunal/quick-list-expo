import { Image } from "expo-image";
import { useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useColorScheme,
  View,
} from "react-native";

import { ColorPickerDialog } from "@/components/settings/color-picker-dialog";
import { StyleEditor } from "@/components/settings/style-editor";
import {
  Divider,
  SectionTitle,
  SettingRow,
  SettingsPage,
} from "@/components/settings/settings-ui";
import { ThemedSwitch } from "@/components/ui/themed-switch";
import { Icon } from "@/components/ui/icon";
import {
  useFontScale,
  useStyleColors,
  useWhatsAppColors,
  WhatsAppColors,
} from "@/constants/whatsapp";
import {
  APP_STYLES,
  buildCustomStyle,
  type CustomStyle,
  FONT_SCALES,
  type FontSizeSetting,
} from "@/constants/app-styles";
import { Alert } from "@/lib/alert";
import {
  BUBBLE_SWATCHES,
  pickWallpaperImage,
  removeWallpaperImage,
  setStyleImage,
  TEXT_SWATCHES,
  useChatColors,
  WALLPAPER_SWATCHES,
  useStyleImages,
  useWallpaperImage,
} from "@/lib/chat-theme";
import { useStrings } from "@/lib/i18n";
import { useSettings, type ThemeSetting } from "@/lib/settings-provider";

const MODES: ThemeSetting[] = ["system", "light", "dark"];
const FONT_SIZES: FontSizeSetting[] = ["small", "medium", "large"];

export default function ThemeSettingsScreen() {
  const colors = useWhatsAppColors();
  const t = useStrings();
  const fontScale = useFontScale();
  const chat = useChatColors();
  const mode = useColorScheme() === "dark" ? "dark" : "light";
  const { settings, updateSettings } = useSettings();
  const [picking, setPicking] = useState(false);
  const [editor, setEditor] = useState<{
    open: boolean;
    style: CustomStyle | null;
  }>({ open: false, style: null });
  const styleColors = useStyleColors();
  const ownImage = useWallpaperImage();
  const styleImages = useStyleImages();

  /** Uses a style. It replaces your own colors, and your own photo too
   * if the style has a photo of its own. */
  const selectStyle = (id: string, hasImage: boolean) => {
    updateSettings({
      chatStyle: id,
      wallpaperColor: null,
      bubbleColor: null,
      bubbleTextColor: null,
    });
    if (hasImage && ownImage) removeWallpaperImage().catch(() => {});
  };

  const saveStyle = (style: CustomStyle, hasImage: boolean) => {
    const exists = settings.customStyles.some((own) => own.id === style.id);
    updateSettings({
      customStyles: exists
        ? settings.customStyles.map((own) =>
            own.id === style.id ? style : own,
          )
        : [style, ...settings.customStyles],
    });
    // Use it right away, without your own colors on top.
    selectStyle(style.id, hasImage);
  };

  const deleteStyle = (style: CustomStyle) => {
    Alert.alert(t.theme.deleteStyleTitle(style.name), undefined, [
      { text: t.common.cancel, style: "cancel" },
      {
        text: t.common.delete,
        style: "destructive",
        onPress: () => {
          setStyleImage(style.id, null);
          updateSettings({
            customStyles: settings.customStyles.filter(
              (own) => own.id !== style.id,
            ),
            ...(settings.chatStyle === style.id && { chatStyle: "classic" }),
          });
        },
      },
    ]);
  };

  const hasCustom =
    settings.fontSize !== "medium" ||
    settings.wallpaperColor !== null ||
    settings.bubbleColor !== null ||
    settings.bubbleTextColor !== null ||
    ownImage !== null;

  const choosePhoto = () => {
    setPicking(true);
    pickWallpaperImage()
      .catch((error) => {
        console.warn("Couldn't set wallpaper", error);
        Alert.alert(
          t.theme.photoFailed,
          error instanceof Error ? error.message : t.common.tryAgain,
        );
      })
      .finally(() => setPicking(false));
  };

  const resetAll = () => {
    updateSettings({
      chatStyle: "classic",
      fontSize: "medium",
      wallpaperColor: null,
      bubbleColor: null,
      bubbleTextColor: null,
    });
    removeWallpaperImage().catch(() => {});
  };

  return (
    <SettingsPage title={t.theme.title}>
      {/* Live preview of the inside of a list. */}
      <View
        accessibilityLabel={t.theme.preview}
        style={[styles.preview, { backgroundColor: chat.wallpaper }]}
      >
        {chat.wallpaperImage && (
          <Image
            source={chat.wallpaperImage}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
            accessibilityIgnoresInvertColors
          />
        )}
        {t.theme.previewItems.map((text, i) => (
          <View
            key={text}
            style={[
              styles.bubble,
              { backgroundColor: chat.bubble },
              i === 1 && styles.secondBubble,
            ]}
          >
            <Text
              style={[
                styles.bubbleText,
                { color: chat.bubbleText, fontSize: 15 * fontScale },
              ]}
            >
              {text}
            </Text>
            <Text
              style={[
                styles.bubbleMeta,
                { color: chat.bubbleMeta, fontSize: 11 * fontScale },
              ]}
            >
              12:0{i + 4}
            </Text>
          </View>
        ))}
      </View>

      <SectionTitle>{t.theme.mode}</SectionTitle>
      {MODES.map((value) => {
        const selected = settings.theme === value;
        return (
          <Pressable
            key={value}
            accessibilityRole="radio"
            accessibilityState={{ checked: selected }}
            onPress={() => updateSettings({ theme: value })}
            style={({ pressed }) => [
              styles.radioRow,
              pressed && { backgroundColor: colors.pressed },
            ]}
          >
            <View
              style={[
                styles.radio,
                { borderColor: selected ? colors.accent : colors.subText },
              ]}
            >
              {selected && (
                <View
                  style={[styles.radioDot, { backgroundColor: colors.accent }]}
                />
              )}
            </View>
            <Text style={[styles.radioText, { color: colors.headerText }]}>
              {t.themeMode[value]}
            </Text>
          </Pressable>
        );
      })}

      <Divider />
      <SectionTitle>{t.theme.style}</SectionTitle>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.styles}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t.theme.createStyle}
          onPress={() => setEditor({ open: true, style: null })}
          style={styles.styleItem}
        >
          <View
            style={[
              styles.styleCard,
              styles.createCard,
              { borderColor: colors.accent },
            ]}
          >
            <Icon name="add" size={28} color={colors.accent} />
          </View>
          <Text style={[styles.styleName, { color: colors.accent }]}>
            {t.theme.create}
          </Text>
        </Pressable>
        {[
          ...settings.customStyles.map((own) => ({
            style: buildCustomStyle(own),
            own,
          })),
          ...APP_STYLES.map((style) => ({ style, own: null })),
        ].map(({ style, own }) => {
          const selected = settings.chatStyle === style.id;
          const look = { ...WhatsAppColors[mode], ...style[mode] };
          const name = own ? own.name : (t.styles[style.id] ?? style.name);
          return (
            <Pressable
              key={style.id}
              accessibilityRole="radio"
              accessibilityLabel={name}
              accessibilityHint={own ? t.theme.editStyleHint : undefined}
              accessibilityState={{ checked: selected }}
              onPress={() => selectStyle(style.id, !!styleImages[style.id])}
              onLongPress={
                own ? () => setEditor({ open: true, style: own }) : undefined
              }
              delayLongPress={300}
              style={styles.styleItem}
            >
              <View
                style={[
                  styles.styleCard,
                  { backgroundColor: look.wallpaper },
                  {
                    borderColor: selected ? colors.accent : colors.divider,
                    borderWidth: selected ? 2.5 : 1,
                  },
                ]}
              >
                {styleImages[style.id] && (
                  <Image
                    source={styleImages[style.id]}
                    style={StyleSheet.absoluteFill}
                    contentFit="cover"
                    accessibilityIgnoresInvertColors
                  />
                )}
                <View
                  style={[styles.miniHeader, { backgroundColor: look.header }]}
                >
                  <View
                    style={[styles.miniDot, { backgroundColor: look.accent }]}
                  />
                </View>
                <View
                  style={[styles.miniBubble, { backgroundColor: look.bubble }]}
                >
                  <View
                    style={[
                      styles.miniLine,
                      { backgroundColor: look.bubbleText },
                    ]}
                  />
                </View>
                {own && (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={t.theme.editStyle}
                    hitSlop={6}
                    onPress={() => setEditor({ open: true, style: own })}
                    style={[
                      styles.editBadge,
                      { backgroundColor: colors.header },
                    ]}
                  >
                    <Icon name="edit" size={14} color={colors.icon} />
                  </Pressable>
                )}
              </View>
              <Text
                numberOfLines={1}
                style={[
                  styles.styleName,
                  { color: selected ? colors.accent : colors.headerText },
                ]}
              >
                {name}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <SettingRow
        icon="theme"
        title={t.theme.wholeApp}
        subtitle={
          settings.styleAppWide ? t.theme.wholeAppOn : t.theme.wholeAppOff
        }
        trailing={
          <ThemedSwitch
            value={settings.styleAppWide}
            onValueChange={(styleAppWide) => updateSettings({ styleAppWide })}
            accessibilityLabel={t.theme.wholeAppLabel}
          />
        }
      />

      <Divider />
      <SectionTitle>{t.theme.fontSize}</SectionTitle>
      <View accessibilityRole="radiogroup" style={styles.fontSizes}>
        {FONT_SIZES.map((value) => {
          const selected = settings.fontSize === value;
          return (
            <Pressable
              key={value}
              accessibilityRole="radio"
              accessibilityLabel={t.theme.fontSizes[value]}
              accessibilityState={{ checked: selected }}
              onPress={() => updateSettings({ fontSize: value })}
              style={[
                styles.fontSize,
                {
                  backgroundColor: selected ? colors.chipSelected : colors.chip,
                  borderColor: selected ? colors.accent : "transparent",
                },
              ]}
            >
              <Text
                style={{
                  fontSize: 18 * FONT_SCALES[value],
                  fontWeight: "600",
                  color: selected ? colors.chipTextSelected : colors.chipText,
                }}
              >
                Aa
              </Text>
              <Text
                style={[
                  styles.fontSizeLabel,
                  {
                    color: selected ? colors.chipTextSelected : colors.chipText,
                  },
                ]}
              >
                {t.theme.fontSizes[value]}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <Divider />
      <SectionTitle>{t.theme.wallpaper}</SectionTitle>
      <SettingRow
        icon="gallery"
        title={ownImage ? t.theme.changePhoto : t.theme.choosePhoto}
        subtitle={picking ? t.theme.openingPhotos : t.theme.photoHint}
        onPress={picking ? undefined : choosePhoto}
      />
      {ownImage && (
        <SettingRow
          icon="delete"
          title={t.theme.removePhoto}
          danger
          onPress={() => removeWallpaperImage().catch(() => {})}
        />
      )}
      <Swatches
        label={t.theme.wallpaperColor}
        colors={WALLPAPER_SWATCHES}
        current={chat.wallpaper}
        value={settings.wallpaperColor}
        onChange={(wallpaperColor) => updateSettings({ wallpaperColor })}
      />

      <Divider />
      <SectionTitle>{t.theme.bubble}</SectionTitle>
      <Swatches
        label={t.theme.bubbleColor}
        colors={BUBBLE_SWATCHES}
        current={chat.bubble}
        value={settings.bubbleColor}
        onChange={(bubbleColor) => updateSettings({ bubbleColor })}
      />

      <SectionTitle>{t.theme.textColor}</SectionTitle>
      <Swatches
        label={t.theme.textColor}
        colors={TEXT_SWATCHES}
        current={chat.bubbleText}
        value={settings.bubbleTextColor}
        onChange={(bubbleTextColor) => updateSettings({ bubbleTextColor })}
      />

      {(hasCustom || settings.chatStyle !== "classic") && (
        <>
          <Divider />
          <SettingRow
            icon="retry"
            title={t.theme.reset}
            subtitle={t.theme.resetHint}
            onPress={resetAll}
          />
        </>
      )}
      <StyleEditor
        visible={editor.open}
        editing={editor.style}
        startFrom={{
          accent: styleColors.accent,
          wallpaper: chat.wallpaper,
          bubble: chat.bubble,
          bubbleText: chat.bubbleText,
        }}
        onSave={saveStyle}
        onDelete={deleteStyle}
        onClose={() => setEditor((current) => ({ ...current, open: false }))}
      />
    </SettingsPage>
  );
}

/**
 * A row of color circles; the first one ("style") clears your choice and
 * the last opens a picker for any color.
 */
function Swatches({
  label,
  colors: swatches,
  current,
  value,
  onChange,
}: {
  label: string;
  colors: string[];
  /** The color in use now, where the picker starts. */
  current: string;
  value: string | null;
  onChange: (color: string | null) => void;
}) {
  const colors = useWhatsAppColors();
  const t = useStrings();
  const [picking, setPicking] = useState(false);
  // A color picked with the picker rather than one of the circles.
  const custom =
    value !== null &&
    !swatches.some((color) => color.toLowerCase() === value.toLowerCase());
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={label}
      style={styles.swatches}
    >
      <Pressable
        accessibilityRole="radio"
        accessibilityLabel={t.theme.styleColor}
        accessibilityState={{ checked: value === null }}
        onPress={() => onChange(null)}
        style={[
          styles.swatch,
          styles.autoSwatch,
          {
            borderColor: value === null ? colors.accent : colors.divider,
            borderWidth: value === null ? 2.5 : 1,
          },
        ]}
      >
        <Text style={[styles.autoText, { color: colors.subText }]}>
          {t.theme.auto}
        </Text>
      </Pressable>
      {swatches.map((color) => {
        const selected = value?.toLowerCase() === color.toLowerCase();
        return (
          <Pressable
            key={color}
            accessibilityRole="radio"
            accessibilityLabel={color}
            accessibilityState={{ checked: selected }}
            onPress={() => onChange(color)}
            style={[
              styles.swatch,
              {
                backgroundColor: color,
                borderColor: selected ? colors.accent : colors.divider,
                borderWidth: selected ? 2.5 : 1,
              },
            ]}
          >
            {selected && (
              <Icon
                name="check"
                size={18}
                color={isLight(color) ? "#111B21" : "#FFFFFF"}
              />
            )}
          </Pressable>
        );
      })}
      <Pressable
        accessibilityRole="radio"
        accessibilityLabel={t.theme.customColor}
        accessibilityHint={t.theme.customColorHint}
        accessibilityState={{ checked: custom }}
        onPress={() => setPicking(true)}
        style={[
          styles.swatch,
          {
            backgroundColor: custom ? value : colors.chip,
            borderColor: custom ? colors.accent : colors.divider,
            borderWidth: custom ? 2.5 : 1,
          },
        ]}
      >
        <Icon
          name="palette"
          size={20}
          color={
            custom ? (isLight(value) ? "#111B21" : "#FFFFFF") : colors.icon
          }
        />
      </Pressable>
      <ColorPickerDialog
        visible={picking}
        title={label}
        initialColor={value ?? current}
        onSave={onChange}
        onClose={() => setPicking(false)}
      />
    </View>
  );
}

function isLight(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  return r * 0.299 + g * 0.587 + b * 0.114 > 160;
}

const styles = StyleSheet.create({
  preview: {
    height: 170,
    marginHorizontal: 16,
    marginTop: 12,
    marginBottom: 4,
    borderRadius: 16,
    overflow: "hidden",
    justifyContent: "center",
    paddingHorizontal: 14,
    gap: 8,
  },
  bubble: {
    alignSelf: "flex-end",
    maxWidth: "80%",
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    borderTopRightRadius: 2,
  },
  secondBubble: { marginRight: 0 },
  bubbleText: { fontSize: 15 },
  bubbleMeta: { fontSize: 11 },
  radioRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
    paddingHorizontal: 24,
    paddingVertical: 12,
  },
  radio: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
  },
  radioDot: { width: 10, height: 10, borderRadius: 5 },
  radioText: { fontSize: 16 },
  styles: { gap: 14, paddingHorizontal: 20, paddingVertical: 8 },
  styleItem: { alignItems: "center", gap: 6 },
  styleCard: {
    width: 72,
    height: 96,
    borderRadius: 12,
    overflow: "hidden",
    alignItems: "flex-end",
    gap: 18,
  },
  miniHeader: {
    alignSelf: "stretch",
    height: 18,
    justifyContent: "center",
    paddingLeft: 8,
  },
  miniDot: { width: 8, height: 8, borderRadius: 4 },
  miniBubble: {
    marginRight: 8,
    width: 44,
    paddingHorizontal: 6,
    paddingVertical: 8,
    borderRadius: 6,
  },
  miniLine: { height: 3, borderRadius: 2, opacity: 0.7 },
  styleName: { fontSize: 13, fontWeight: "500", maxWidth: 76 },
  swatches: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
    paddingHorizontal: 20,
    paddingVertical: 8,
  },
  swatch: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  autoSwatch: {},
  createCard: {
    borderWidth: 2,
    borderStyle: "dashed",
    alignItems: "center",
    justifyContent: "center",
  },
  editBadge: {
    position: "absolute",
    right: 4,
    bottom: 4,
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
  },
  fontSizes: {
    flexDirection: "row",
    gap: 10,
    paddingHorizontal: 20,
    paddingVertical: 8,
  },
  fontSize: {
    flex: 1,
    height: 72,
    borderRadius: 14,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
    gap: 2,
  },
  fontSizeLabel: { fontSize: 13, fontWeight: "500" },
  autoText: { fontSize: 11, fontWeight: "600" },
});
