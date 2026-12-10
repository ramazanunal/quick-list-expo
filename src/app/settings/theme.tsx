import { Image } from "expo-image";
import { useState } from "react";
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  useColorScheme,
  View,
} from "react-native";

import {
  Divider,
  SectionTitle,
  SettingRow,
  SettingsPage,
} from "@/components/settings/settings-ui";
import { Icon } from "@/components/ui/icon";
import {
  useFontScale,
  useWhatsAppColors,
  WhatsAppColors,
} from "@/constants/whatsapp";
import {
  APP_STYLES,
  FONT_SCALES,
  type FontSizeSetting,
} from "@/constants/app-styles";
import {
  BUBBLE_SWATCHES,
  pickWallpaperImage,
  removeWallpaperImage,
  TEXT_SWATCHES,
  useChatColors,
  WALLPAPER_SWATCHES,
} from "@/lib/chat-theme";
import { useSettings, type ThemeSetting } from "@/lib/settings-provider";

const MODES: { value: ThemeSetting; label: string }[] = [
  { value: "system", label: "System default" },
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
];

const FONT_SIZES: { value: FontSizeSetting; label: string }[] = [
  { value: "small", label: "Small" },
  { value: "medium", label: "Medium" },
  { value: "large", label: "Large" },
];

export default function ThemeSettingsScreen() {
  const colors = useWhatsAppColors();
  const fontScale = useFontScale();
  const chat = useChatColors();
  const mode = useColorScheme() === "dark" ? "dark" : "light";
  const { settings, updateSettings } = useSettings();
  const [picking, setPicking] = useState(false);

  const hasCustom =
    settings.fontSize !== "medium" ||
    settings.wallpaperColor !== null ||
    settings.bubbleColor !== null ||
    settings.bubbleTextColor !== null ||
    chat.wallpaperImage !== null;

  const choosePhoto = () => {
    setPicking(true);
    pickWallpaperImage()
      .catch((error) => {
        console.warn("Couldn't set wallpaper", error);
        Alert.alert(
          "Couldn't use that photo",
          error instanceof Error ? error.message : "Please try again.",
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
    <SettingsPage title="Theme">
      {/* Live preview of the inside of a list. */}
      <View
        accessibilityLabel="Preview"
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
        {["Buy milk", "Call mom at 6 🎉"].map((text, i) => (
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

      <SectionTitle>Mode</SectionTitle>
      {MODES.map((option) => {
        const selected = settings.theme === option.value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="radio"
            accessibilityState={{ checked: selected }}
            onPress={() => updateSettings({ theme: option.value })}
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
              {option.label}
            </Text>
          </Pressable>
        );
      })}

      <Divider />
      <SectionTitle>Style</SectionTitle>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.styles}
      >
        {APP_STYLES.map((style) => {
          const selected = settings.chatStyle === style.id;
          const look = { ...WhatsAppColors[mode], ...style[mode] };
          return (
            <Pressable
              key={style.id}
              accessibilityRole="radio"
              accessibilityLabel={style.name}
              accessibilityState={{ checked: selected }}
              onPress={() =>
                // A style replaces your own colors (not your photo).
                updateSettings({
                  chatStyle: style.id,
                  wallpaperColor: null,
                  bubbleColor: null,
                  bubbleTextColor: null,
                })
              }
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
              </View>
              <Text
                style={[
                  styles.styleName,
                  { color: selected ? colors.accent : colors.headerText },
                ]}
              >
                {style.name}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <SettingRow
        icon="theme"
        title="Apply to the whole app"
        subtitle={
          settings.styleAppWide
            ? "Colors, icons, headers and settings use this style"
            : "Only the inside of lists uses this style"
        }
        trailing={
          <Switch
            value={settings.styleAppWide}
            onValueChange={(styleAppWide) => updateSettings({ styleAppWide })}
            trackColor={{ true: colors.accent }}
            accessibilityLabel="Apply style to the whole app"
          />
        }
      />

      <Divider />
      <SectionTitle>Font size</SectionTitle>
      <View accessibilityRole="radiogroup" style={styles.fontSizes}>
        {FONT_SIZES.map((option) => {
          const selected = settings.fontSize === option.value;
          return (
            <Pressable
              key={option.value}
              accessibilityRole="radio"
              accessibilityLabel={option.label}
              accessibilityState={{ checked: selected }}
              onPress={() => updateSettings({ fontSize: option.value })}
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
                  fontSize: 18 * FONT_SCALES[option.value],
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
                {option.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <Divider />
      <SectionTitle>Wallpaper</SectionTitle>
      <SettingRow
        icon="gallery"
        title={chat.wallpaperImage ? "Change photo" : "Choose a photo"}
        subtitle={
          picking ? "Opening your photos…" : "Use your own picture as wallpaper"
        }
        onPress={picking ? undefined : choosePhoto}
      />
      {chat.wallpaperImage && (
        <SettingRow
          icon="delete"
          title="Remove photo"
          danger
          onPress={() => removeWallpaperImage().catch(() => {})}
        />
      )}
      <Swatches
        label="Wallpaper color"
        colors={WALLPAPER_SWATCHES}
        value={settings.wallpaperColor}
        onChange={(wallpaperColor) => updateSettings({ wallpaperColor })}
      />

      <Divider />
      <SectionTitle>Message bubble</SectionTitle>
      <Swatches
        label="Bubble color"
        colors={BUBBLE_SWATCHES}
        value={settings.bubbleColor}
        onChange={(bubbleColor) => updateSettings({ bubbleColor })}
      />

      <SectionTitle>Text color</SectionTitle>
      <Swatches
        label="Text color"
        colors={TEXT_SWATCHES}
        value={settings.bubbleTextColor}
        onChange={(bubbleTextColor) => updateSettings({ bubbleTextColor })}
      />

      {(hasCustom || settings.chatStyle !== "classic") && (
        <>
          <Divider />
          <SettingRow
            icon="retry"
            title="Reset to default"
            subtitle="Classic style, medium text, no photo, no custom colors"
            onPress={resetAll}
          />
        </>
      )}
    </SettingsPage>
  );
}

/** A row of color circles; the first one ("style") clears your choice. */
function Swatches({
  label,
  colors: swatches,
  value,
  onChange,
}: {
  label: string;
  colors: string[];
  value: string | null;
  onChange: (color: string | null) => void;
}) {
  const colors = useWhatsAppColors();
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={label}
      style={styles.swatches}
    >
      <Pressable
        accessibilityRole="radio"
        accessibilityLabel="Use the style's color"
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
        <Text style={[styles.autoText, { color: colors.subText }]}>Auto</Text>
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
  styleName: { fontSize: 13, fontWeight: "500" },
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
