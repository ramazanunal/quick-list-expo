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

/**
 * A style the user made (Settings → Theme → Create): a name and four
 * colors. The rest of its light and dark palettes are worked out from them.
 */
export type StyleColors = {
  accent: string;
  wallpaper: string;
  bubble: string;
  bubbleText: string;
};

export type CustomStyle = StyleColors & {
  id: string;
  name: string;
  /**
   * The user's own dark mode colors. Left out (never undefined: Firestore
   * rejects that) to work dark mode out from the light colors.
   */
  dark?: StyleColors;
};

export const CUSTOM_PREFIX = "custom-";

export function newCustomStyleId() {
  return `${CUSTOM_PREFIX}${Date.now().toString(36)}`;
}

export function findAppStyle(id: string, custom: CustomStyle[] = []): AppStyle {
  const own = custom.find((style) => style.id === id);
  if (own) return buildCustomStyle(own);
  return APP_STYLES.find((style) => style.id === id) ?? APP_STYLES[0];
}

// ---- Color math for custom styles ---------------------------------------------

type RGB = [number, number, number];

function toRgb(hex: string): RGB {
  const n = parseInt(hex.replace("#", "").slice(0, 6), 16) || 0;
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function toHex([r, g, b]: RGB) {
  return `#${[r, g, b]
    .map((v) => Math.round(v).toString(16).padStart(2, "0"))
    .join("")}`;
}

/** `amount` of the way from color a to color b (0 = a, 1 = b). */
export function mix(a: string, b: string, amount: number) {
  const [x, y] = [toRgb(a), toRgb(b)];
  return toHex(x.map((v, i) => v + (y[i] - v) * amount) as RGB);
}

function rgba(hex: string, alpha: number) {
  const [r, g, b] = toRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function isLightColor(hex: string) {
  const [r, g, b] = toRgb(hex);
  return r * 0.299 + g * 0.587 + b * 0.114 > 160;
}

const WHITE = "#FFFFFF";
const BLACK = "#000000";
const DARK_BASE = "#0E1316";

function luminance(hex: string) {
  const [r, g, b] = toRgb(hex);
  return (r * 0.299 + g * 0.587 + b * 0.114) / 255;
}

/**
 * Full palettes from a custom style's four colors, so the whole app takes
 * them on: headers, pages and fields are tinted with the wallpaper color,
 * buttons, icons and selections use the accent. Light mode keeps the list
 * colors as chosen; dark mode keeps their hue on dark backgrounds.
 */
export function buildCustomStyle(style: CustomStyle): AppStyle {
  const { accent, wallpaper, bubble, bubbleText } = style;

  // Light: pale versions of the wallpaper, so dark text stays readable.
  const tint = (amount: number) => mix(wallpaper, WHITE, amount);
  const deep = mix(accent, BLACK, 0.45);
  const light: StylePalette = {
    accent,
    icon: accent,
    headerIcon: deep,
    header: tint(0.7),
    background: tint(0.9),
    inputBar: tint(0.78),
    input: WHITE,
    search: tint(0.8),
    chip: tint(0.8),
    chipSelected: mix(accent, WHITE, 0.78),
    chipTextSelected: deep,
    divider: tint(0.65),
    pressed: tint(0.82),
    selectedRow: rgba(accent, 0.16),
    tickDone: accent,
    badgeText: isLightColor(accent) ? "#111B21" : WHITE,
    wallpaper,
    bubble,
    bubbleText,
  };

  if (style.dark) {
    return {
      id: style.id,
      name: style.name,
      light,
      dark: darkPalette(style.dark),
    };
  }

  // Dark: deep versions of the wallpaper, so light text stays readable.
  const shade = (amount: number) => mix(wallpaper, DARK_BASE, amount);
  const darkAccent =
    luminance(accent) > 0.45 ? accent : mix(accent, WHITE, 0.3);
  const darkBubble =
    luminance(bubble) > 0.4 ? mix(bubble, BLACK, 0.65) : bubble;
  const dark: StylePalette = {
    accent: darkAccent,
    icon: darkAccent,
    headerIcon: mix(accent, WHITE, 0.8),
    header: shade(0.78),
    background: shade(0.88),
    inputBar: shade(0.9),
    input: shade(0.78),
    search: shade(0.78),
    chip: shade(0.78),
    chipSelected: mix(accent, DARK_BASE, 0.6),
    chipTextSelected: mix(accent, WHITE, 0.8),
    divider: shade(0.72),
    pressed: shade(0.75),
    selectedRow: rgba(darkAccent, 0.2),
    tickDone: darkAccent,
    badgeText: DARK_BASE,
    wallpaper: luminance(wallpaper) > 0.25 ? shade(0.82) : wallpaper,
    bubble: darkBubble,
    bubbleText: isLightColor(darkBubble) ? "#111B21" : "#ECEFF1",
  };

  return { id: style.id, name: style.name, light, dark };
}

/** Dark palette from colors the user chose for dark mode, used as chosen. */
function darkPalette(colors: StyleColors): StylePalette {
  const { accent, wallpaper, bubble, bubbleText } = colors;
  // Pages and headers stay dark whatever the wallpaper, for light text.
  const shade = (amount: number) => mix(wallpaper, DARK_BASE, amount);
  return {
    accent,
    icon: accent,
    headerIcon: mix(accent, WHITE, 0.8),
    header: shade(0.78),
    background: shade(0.88),
    inputBar: shade(0.9),
    input: shade(0.78),
    search: shade(0.78),
    chip: shade(0.78),
    chipSelected: mix(accent, DARK_BASE, 0.6),
    chipTextSelected: mix(accent, WHITE, 0.8),
    divider: shade(0.72),
    pressed: shade(0.75),
    selectedRow: rgba(accent, 0.2),
    tickDone: accent,
    badgeText: isLightColor(accent) ? DARK_BASE : WHITE,
    wallpaper,
    bubble,
    bubbleText,
  };
}

/** The four colors dark mode works out by itself, as a starting point. */
export function autoDarkColors(style: CustomStyle): StyleColors {
  const { dark } = buildCustomStyle({ ...style, dark: undefined });
  return {
    accent: dark.accent!,
    wallpaper: dark.wallpaper!,
    bubble: dark.bubble!,
    bubbleText: dark.bubbleText!,
  };
}

export type FontSizeSetting = "small" | "medium" | "large";

/** Text size multipliers for Settings → Theme → Font size. */
export const FONT_SCALES: Record<FontSizeSetting, number> = {
  small: 0.88,
  medium: 1,
  large: 1.15,
};
