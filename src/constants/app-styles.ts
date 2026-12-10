/**
 * App-wide color styles (Settings → Theme). Each one overrides the default
 * WhatsApp palette in light and dark mode; Classic overrides nothing.
 * Keys match WhatsAppColors in constants/whatsapp.ts.
 */
export type StylePalette = Partial<{
  header: string;
  background: string;
  inputBar: string;
  input: string;
  search: string;
  chip: string;
  chipSelected: string;
  chipTextSelected: string;
  divider: string;
  pressed: string;
  selectedRow: string;
  accent: string;
  icon: string;
  headerIcon: string;
  badgeText: string;
  tickDone: string;
  wallpaper: string;
  bubble: string;
  bubbleText: string;
}>;

export type AppStyle = {
  id: string;
  name: string;
  light: StylePalette;
  dark: StylePalette;
};

export const APP_STYLES: AppStyle[] = [
  { id: "classic", name: "Classic", light: {}, dark: {} },
  {
    id: "ocean",
    name: "Ocean",
    light: {
      accent: "#1A73C9",
      icon: "#1A73C9",
      headerIcon: "#0F4C85",
      header: "#F4F9FD",
      inputBar: "#EAF2F9",
      search: "#EAF2F9",
      chip: "#EAF2F9",
      chipSelected: "#D3E7FA",
      chipTextSelected: "#0F4C85",
      pressed: "#EEF5FB",
      selectedRow: "rgba(26, 115, 201, 0.14)",
      tickDone: "#1A73C9",
      wallpaper: "#DCEBF5",
      bubble: "#C6E4FF",
      bubbleText: "#0B2540",
    },
    dark: {
      accent: "#4DA3F0",
      icon: "#4DA3F0",
      headerIcon: "#CFE6FB",
      header: "#16232E",
      background: "#0F1A23",
      inputBar: "#0A1A26",
      input: "#16232E",
      search: "#16232E",
      chip: "#16232E",
      chipSelected: "#123552",
      chipTextSelected: "#CFE6FB",
      divider: "#1E2D39",
      pressed: "#16232E",
      selectedRow: "rgba(77, 163, 240, 0.18)",
      badgeText: "#0F1A23",
      wallpaper: "#0A1A26",
      bubble: "#1E4A6E",
      bubbleText: "#E6F1FA",
    },
  },
  {
    id: "sunset",
    name: "Sunset",
    light: {
      accent: "#D9622B",
      icon: "#D9622B",
      headerIcon: "#8A3510",
      header: "#FFFAF6",
      inputBar: "#FBEFE6",
      search: "#FBEFE6",
      chip: "#FBEFE6",
      chipSelected: "#FFE0CC",
      chipTextSelected: "#8A3510",
      pressed: "#FBF1EA",
      selectedRow: "rgba(217, 98, 43, 0.14)",
      wallpaper: "#F8E7DA",
      bubble: "#FFD8BF",
      bubbleText: "#3B1D0E",
    },
    dark: {
      accent: "#F08A50",
      icon: "#F08A50",
      headerIcon: "#FFE0CC",
      header: "#2A1C14",
      background: "#1A120D",
      inputBar: "#1E120C",
      input: "#2A1C14",
      search: "#2A1C14",
      chip: "#2A1C14",
      chipSelected: "#4A2A18",
      chipTextSelected: "#FFE0CC",
      divider: "#33241A",
      pressed: "#2A1C14",
      selectedRow: "rgba(240, 138, 80, 0.18)",
      badgeText: "#1A120D",
      wallpaper: "#1E120C",
      bubble: "#7A3E1D",
      bubbleText: "#FBE9DD",
    },
  },
  {
    id: "lavender",
    name: "Lavender",
    light: {
      accent: "#7B57C7",
      icon: "#7B57C7",
      headerIcon: "#4A2E8A",
      header: "#FBF9FE",
      inputBar: "#F2EEF9",
      search: "#F2EEF9",
      chip: "#F2EEF9",
      chipSelected: "#E6DCFA",
      chipTextSelected: "#4A2E8A",
      pressed: "#F4F0FB",
      selectedRow: "rgba(123, 87, 199, 0.14)",
      wallpaper: "#ECE6F5",
      bubble: "#DCCEF7",
      bubbleText: "#23163D",
    },
    dark: {
      accent: "#A98BEA",
      icon: "#A98BEA",
      headerIcon: "#E6DCFA",
      header: "#1F182C",
      background: "#15101F",
      inputBar: "#15101F",
      input: "#1F182C",
      search: "#1F182C",
      chip: "#1F182C",
      chipSelected: "#33265A",
      chipTextSelected: "#E6DCFA",
      divider: "#2A2238",
      pressed: "#1F182C",
      selectedRow: "rgba(169, 139, 234, 0.18)",
      badgeText: "#15101F",
      wallpaper: "#15101F",
      bubble: "#4B3A78",
      bubbleText: "#EEE8FA",
    },
  },
  {
    id: "graphite",
    name: "Graphite",
    light: {
      accent: "#3C4650",
      icon: "#3C4650",
      headerIcon: "#1C1E21",
      inputBar: "#EEF0F2",
      search: "#EEF0F2",
      chip: "#EEF0F2",
      chipSelected: "#DDE1E5",
      chipTextSelected: "#1C1E21",
      selectedRow: "rgba(60, 70, 80, 0.12)",
      wallpaper: "#E4E6E8",
      bubble: "#FFFFFF",
      bubbleText: "#1C1E21",
    },
    dark: {
      accent: "#AEB8C2",
      icon: "#AEB8C2",
      headerIcon: "#ECEEF0",
      header: "#1C1F22",
      background: "#121416",
      inputBar: "#121416",
      input: "#1C1F22",
      search: "#1C1F22",
      chip: "#1C1F22",
      chipSelected: "#2E3236",
      chipTextSelected: "#ECEEF0",
      divider: "#262A2E",
      pressed: "#1C1F22",
      selectedRow: "rgba(174, 184, 194, 0.16)",
      badgeText: "#121416",
      wallpaper: "#121416",
      bubble: "#2E3236",
      bubbleText: "#ECEEF0",
    },
  },
];

export function findAppStyle(id: string) {
  return APP_STYLES.find((style) => style.id === id) ?? APP_STYLES[0];
}

export type FontSizeSetting = "small" | "medium" | "large";

/** Text size multipliers for Settings → Theme → Font size. */
export const FONT_SCALES: Record<FontSizeSetting, number> = {
  small: 0.88,
  medium: 1,
  large: 1.15,
};
