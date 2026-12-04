import { useColorScheme } from "react-native";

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
    badgeText: "#FFFFFF",
    pressed: "#F5F6F6",
    selectedRow: "rgba(37, 211, 102, 0.15)",
    danger: "#EA0038",
    link: "#027EB5",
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
    badgeText: "#111B21",
    pressed: "#202C33",
    selectedRow: "rgba(37, 211, 102, 0.18)",
    danger: "#F15C6D",
    link: "#53BDEB",
    linkCard: "rgba(0, 0, 0, 0.2)",
  },
};

export function useWhatsAppColors() {
  return WhatsAppColors[useColorScheme() === "dark" ? "dark" : "light"];
}
