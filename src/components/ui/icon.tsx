import { SymbolView, type AndroidSymbol, type SFSymbol } from "expo-symbols";
import type { ColorValue, StyleProp, ViewStyle } from "react-native";

/**
 * App icons: Material Symbols on Android and web, SF Symbols on iOS —
 * the same split WhatsApp uses on each platform.
 */
const ICONS = {
  back: { ios: "chevron.left", android: "arrow_back" },
  close: { ios: "xmark", android: "close" },
  delete: { ios: "trash", android: "delete" },
  send: { ios: "paperplane.fill", android: "send" },
  add: { ios: "plus", android: "add" },
  newList: { ios: "square.and.pencil", android: "playlist_add" },
  more: { ios: "ellipsis", android: "more_vert" },
  search: { ios: "magnifyingglass", android: "search" },
  check: { ios: "checkmark", android: "check" },
  globe: { ios: "globe", android: "language" },
  settings: { ios: "gearshape", android: "settings" },
  calendar: { ios: "calendar", android: "calendar_month" },
  clock: { ios: "clock", android: "schedule" },
  logout: { ios: "rectangle.portrait.and.arrow.right", android: "logout" },
  chevronRight: { ios: "chevron.right", android: "chevron_right" },
  person: { ios: "person.fill", android: "person" },
} satisfies Record<string, { ios: SFSymbol; android: AndroidSymbol }>;

export type IconName = keyof typeof ICONS;

type IconProps = {
  name: IconName;
  size?: number;
  color: ColorValue;
  style?: StyleProp<ViewStyle>;
};

export function Icon({ name, size = 24, color, style }: IconProps) {
  const { ios, android } = ICONS[name];

  return (
    <SymbolView
      name={{ ios, android, web: android }}
      size={size}
      tintColor={color}
      style={[{ width: size, height: size }, style]}
      accessibilityElementsHidden
      importantForAccessibility="no"
    />
  );
}
