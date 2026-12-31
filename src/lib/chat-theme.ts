import AsyncStorage from "@react-native-async-storage/async-storage";
import { File, Paths } from "expo-file-system";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import * as ImagePicker from "expo-image-picker";
import { useSyncExternalStore } from "react";

import { mix } from "@/constants/app-styles";
import { useStyleColors } from "@/constants/whatsapp";
import { useSettings } from "@/lib/settings-provider";

/** Swatches for picking your own colors. */
export const WALLPAPER_SWATCHES = [
  "#EFEAE2",
  "#DCEBF5",
  "#E3F2E1",
  "#F8E7DA",
  "#ECE6F5",
  "#FCE4EC",
  "#E4E6E8",
  "#0B141A",
  "#0A1A26",
  "#15101F",
];
export const BUBBLE_SWATCHES = [
  "#D9FDD3",
  "#FFFFFF",
  "#C6E4FF",
  "#FFD8BF",
  "#DCCEF7",
  "#FFF3B0",
  "#F8C8DC",
  "#005C4B",
  "#1E4A6E",
  "#2E3236",
];
export const TEXT_SWATCHES = [
  "#111B21",
  "#FFFFFF",
  "#0B2540",
  "#3B1D0E",
  "#23163D",
  "#1B5E20",
];

const isHex = (color: string) => /^#[0-9a-f]{6}$/i.test(color);

/** "#RRGGBB" with an alpha (0–1) added, for softer text such as times. */
function withAlpha(hex: string, alpha: number) {
  if (!/^#[0-9a-f]{6}$/i.test(hex)) return hex;
  return (
    hex +
    Math.round(alpha * 255)
      .toString(16)
      .padStart(2, "0")
  );
}

/**
 * Colors inside a list: the app's style for the current light/dark mode,
 * with the user's own wallpaper, bubble and text colors on top.
 */
export function useChatColors() {
  // Lists always use the style, even when it doesn't color the whole app.
  const colors = useStyleColors();
  const { settings } = useSettings();
  const bubbleText = settings.bubbleTextColor ?? colors.bubbleText;
  const ownImage = useWallpaperImage();
  // Links: the style's accent, pulled toward the bubble's text color so it
  // stays readable on any bubble (lighter on dark bubbles, darker on light).
  const link =
    isHex(bubbleText) && isHex(colors.accent)
      ? mix(colors.accent, bubbleText, 0.35)
      : colors.accent;
  const styleImages = useStyleImages();
  return {
    wallpaper: settings.wallpaperColor ?? colors.wallpaper,
    // Your own photo wins over the style's, like your own colors do.
    wallpaperImage: ownImage ?? styleImages[settings.chatStyle] ?? null,
    bubble: settings.bubbleColor ?? colors.bubble,
    bubbleText,
    /** Times and other small text inside a bubble. */
    bubbleMeta: withAlpha(bubbleText, 0.6),
    /** Links in a bubble, and the edge of a link's preview card. */
    link,
    /** Cards inside a bubble (link previews): a soft shade of its text. */
    bubbleCard: isHex(bubbleText)
      ? withAlpha(bubbleText, 0.08)
      : colors.linkCard,
  };
}

// ---- Wallpaper photo ------------------------------------------------------
// Kept on this device only (in the app's documents folder): photos are
// large, and the colors above already sync through the user's settings.

const IMAGE_KEY = "chat-wallpaper-image";
let image: string | null = null;
const listeners = new Set<() => void>();

function setImage(next: string | null) {
  image = next;
  listeners.forEach((listener) => listener());
}

AsyncStorage.getItem(IMAGE_KEY)
  .then((stored) => {
    if (stored && new File(stored).exists) setImage(stored);
  })
  .catch(() => {});

export function useWallpaperImage() {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => image,
  );
}

/**
 * Lets the user choose a photo, saved phone-screen sized in the app's
 * documents folder. Resolves its file URI, or null if cancelled.
 */
export async function pickImageFile(): Promise<string | null> {
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ["images"],
    quality: 1,
  });
  if (result.canceled) return null;

  const asset = result.assets[0];
  // Phone-screen sized is plenty, and keeps the list fast to open.
  const resized = await ImageManipulator.manipulate(asset.uri)
    .resize(asset.width > asset.height ? { height: 1600 } : { width: 1080 })
    .renderAsync();
  const saved = await resized.saveAsync({
    format: SaveFormat.JPEG,
    compress: 0.8,
  });

  const file = new File(Paths.document, `wallpaper-${Date.now()}.jpg`);
  await new File(saved.uri).copy(file);
  return file.uri;
}

/** Lets the user choose a photo as wallpaper. Resolves false if cancelled. */
export async function pickWallpaperImage() {
  const uri = await pickImageFile();
  if (!uri) return false;
  deleteImageFile(image);
  await AsyncStorage.setItem(IMAGE_KEY, uri);
  setImage(uri);
  return true;
}

export async function removeWallpaperImage() {
  deleteImageFile(image);
  await AsyncStorage.removeItem(IMAGE_KEY);
  setImage(null);
}

// ---- Custom styles' photos ---------------------------------------------------
// Also on this device only, by style id.

const STYLE_IMAGES_KEY = "style-wallpaper-images";
let styleImages: Record<string, string> = {};
const styleListeners = new Set<() => void>();

function setStyleImages(next: Record<string, string>) {
  styleImages = next;
  styleListeners.forEach((listener) => listener());
  AsyncStorage.setItem(STYLE_IMAGES_KEY, JSON.stringify(next)).catch(() => {});
}

AsyncStorage.getItem(STYLE_IMAGES_KEY)
  .then((stored) => {
    if (!stored) return;
    const all = JSON.parse(stored) as Record<string, string>;
    styleImages = Object.fromEntries(
      Object.entries(all).filter(([, uri]) => new File(uri).exists),
    );
    styleListeners.forEach((listener) => listener());
  })
  .catch(() => {});

/** Every custom style's photo on this device, by style id. */
export function useStyleImages() {
  return useSyncExternalStore(
    (listener) => {
      styleListeners.add(listener);
      return () => styleListeners.delete(listener);
    },
    () => styleImages,
  );
}

/** Sets (or with null, removes) a style's photo; the old file is deleted. */
export function setStyleImage(styleId: string, uri: string | null) {
  const old = styleImages[styleId];
  if (old === uri) return;
  if (old) deleteImageFile(old);
  const next = { ...styleImages };
  if (uri) next[styleId] = uri;
  else delete next[styleId];
  setStyleImages(next);
}

/** Deletes a photo file that was picked but not kept. */
export function discardImageFile(uri: string | null) {
  deleteImageFile(uri);
}

function deleteImageFile(uri: string | null) {
  try {
    if (uri) new File(uri).delete();
  } catch {
    // Already gone.
  }
}
