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
  repeat: { ios: "repeat", android: "repeat" },
  logout: { ios: "rectangle.portrait.and.arrow.right", android: "logout" },
  chevronLeft: { ios: "chevron.left", android: "chevron_left" },
  chevronRight: { ios: "chevron.right", android: "chevron_right" },
  person: { ios: "person.fill", android: "person" },
  key: { ios: "key.fill", android: "key" },
  lock: { ios: "lock", android: "lock" },
  mail: { ios: "envelope", android: "mail" },
  edit: { ios: "pencil", android: "edit" },
  help: { ios: "questionmark.circle", android: "help" },
  info: { ios: "info.circle", android: "info" },
  theme: { ios: "circle.lefthalf.filled", android: "brightness_6" },
  palette: { ios: "paintpalette", android: "palette" },
  lists: { ios: "list.bullet", android: "format_list_bulleted" },
  tip: { ios: "lightbulb", android: "lightbulb" },
  feedback: {
    ios: "bubble.left.and.exclamationmark.bubble.right",
    android: "feedback",
  },
  bug: { ios: "ladybug", android: "bug_report" },
  deleteAccount: {
    ios: "person.crop.circle.badge.xmark",
    android: "person_remove",
  },
  camera: { ios: "camera.fill", android: "photo_camera" },
  gallery: { ios: "photo", android: "image" },
  media: { ios: "photo.on.rectangle", android: "perm_media" },
  attach: { ios: "paperclip", android: "attach_file" },
  mic: { ios: "mic.fill", android: "mic" },
  document: { ios: "doc.fill", android: "description" },
  file: { ios: "doc", android: "insert_drive_file" },
  audio: { ios: "headphones", android: "headphones" },
  video: { ios: "video.fill", android: "videocam" },
  play: { ios: "play.fill", android: "play_arrow" },
  pause: { ios: "pause.fill", android: "pause" },
  bell: { ios: "bell.fill", android: "notifications" },
  sound: { ios: "speaker.wave.2", android: "volume_up" },
  vibrate: { ios: "iphone.radiowaves.left.and.right", android: "vibration" },
  copy: { ios: "doc.on.doc", android: "content_copy" },
  share: { ios: "square.and.arrow.up", android: "share" },
  download: { ios: "square.and.arrow.down", android: "download" },
  retry: { ios: "arrow.clockwise", android: "refresh" },
  replay: { ios: "arrow.counterclockwise", android: "replay" },
  back10: { ios: "gobackward.10", android: "replay_10" },
  forward10: { ios: "goforward.10", android: "forward_10" },
  muted: { ios: "speaker.slash.fill", android: "volume_off" },
  fullscreen: {
    ios: "arrow.up.left.and.arrow.down.right",
    android: "fullscreen",
  },
  eye: { ios: "eye", android: "visibility" },
  eyeSlash: { ios: "eye.slash", android: "visibility_off" },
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
