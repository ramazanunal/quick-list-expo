import { useMemo } from "react";
import { useColorScheme } from "react-native";

import {
  DEFAULT_STYLE,
  FONT_SCALES,
  findAppStyle,
  mix,
} from "@/constants/app-styles";
import { useSettings } from "@/lib/settings-provider";

export const ACCENT = "#168C54";

export const WhatsAppColors = {
  light: {
    header: "#FFFFFF",
    headerText: "#111B21",
    subText: "#667781",
    wallpaper: "#EFEAE2",
    bubble: "#D9FDD3",
    bubbleText: "#111B21",
    inputBar: "#F0F2F5",
    input: "#FFFFFF",
    tick: "#667781",
    tickDone: "#53BDEB",
    divider: "#E9EDEF",
    background: "#FFFFFF",
    search: "#F0F2F5",
    chip: "#F0F2F5",
    chipSelected: "#D9FDD3",
    chipText: "#54656F",
    chipTextSelected: "#15603E",
    accent: ACCENT,
    /** Icons on pages, menus and dialogs. */
    icon: "#667781",
    /** Icons in headers. */
    headerIcon: "#111B21",
    badgeText: "#FFFFFF",
    pressed: "#F5F6F6",
    selectedRow: "rgba(37, 211, 102, 0.15)",
    danger: "#EA0038",
    linkCard: "rgba(11, 20, 26, 0.05)",
  },
  dark: {
    header: "#202C33",
    headerText: "#E9EDEF",
    subText: "#8696A0",
    wallpaper: "#0B141A",
    bubble: "#005C4B",
    bubbleText: "#E9EDEF",
    inputBar: "#0B141A",
    input: "#202C33",
    tick: "#8696A0",
    tickDone: "#53BDEB",
    divider: "#222D34",
    background: "#111B21",
    search: "#202C33",
    chip: "#202C33",
    chipSelected: "#103529",
    chipText: "#8696A0",
    chipTextSelected: "#D9FDD3",
    accent: "#21C063",
    icon: "#8696A0",
    headerIcon: "#E9EDEF",
    badgeText: "#111B21",
    pressed: "#202C33",
    selectedRow: "rgba(37, 211, 102, 0.18)",
    danger: "#F15C6D",
    linkCard: "rgba(0, 0, 0, 0.2)",
  },
};

/**
 * The app's colors: light or dark, with the chosen style (Settings → Theme)
 * or the default style if the user keeps theirs to the inside of lists.
 */
export function useWhatsAppColors() {
  const mode = useColorScheme() === "dark" ? "dark" : "light";
  const { chatStyle, styleAppWide, customStyles } = useSettings().settings;
  return useMemo(
    () => ({
      ...WhatsAppColors[mode],
      ...findAppStyle(styleAppWide ? chatStyle : DEFAULT_STYLE, customStyles)[
        mode
      ],
    }),
    [mode, chatStyle, styleAppWide, customStyles],
  );
}

/** The chosen style's colors, whether or not it colors the whole app. */
export function useStyleColors() {
  const mode = useColorScheme() === "dark" ? "dark" : "light";
  const { chatStyle, customStyles } = useSettings().settings;
  return useMemo(
    () => ({
      ...WhatsAppColors[mode],
      ...findAppStyle(chatStyle, customStyles)[mode],
    }),
    [mode, chatStyle, customStyles],
  );
}

/**
 * Multiplier for content text (items, lists, events) from Settings → Theme →
 * Font size. The phone's own font size setting applies on top.
 */
export function useFontScale() {
  return FONT_SCALES[useSettings().settings.fontSize] ?? 1;
}

/**
 * Background for a list's icon circle: the list's own pastel in light mode,
 * tinted a little by the chosen style (Green leaves it as is), and one
 * shared neutral circle for every list in dark mode.
 */
export function useIconBackground() {
  const colors = useWhatsAppColors();
  const dark = useColorScheme() === "dark";
  const tint = colors.chipSelected;
  const green = tint === WhatsAppColors.light.chipSelected;
  return (color: string) => {
    if (dark) return colors.chip;
    return green ? color : mix(color, tint, 0.35);
  };
}
