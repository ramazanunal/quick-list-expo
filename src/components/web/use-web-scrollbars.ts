import { useEffect } from "react";
import { Platform } from "react-native";

import { mix } from "@/constants/app-styles";
import { useWhatsAppColors } from "@/constants/whatsapp";

const STYLE_ID = "quick-list-web-styles";

// Thin scrollbars that take their colors from CSS variables, so a theme
// change only updates the variables. `scrollbar-color` covers Chrome, Edge
// and Firefox; the ::-webkit-scrollbar rules cover Safari.
// Text fields drop the browser's focus outline: the cursor shows the focus.
// Buttons and links keep theirs, for people using the keyboard.
const CSS = `
* {
  scrollbar-width: thin;
  scrollbar-color: var(--scrollbar-thumb) transparent;
}
::-webkit-scrollbar { width: 6px; height: 6px; }
::-webkit-scrollbar-track { background: transparent; }
::-webkit-scrollbar-thumb {
  background-color: var(--scrollbar-thumb);
  border-radius: 3px;
}
::-webkit-scrollbar-thumb:hover { background-color: var(--scrollbar-thumb-hover); }
input:focus, textarea:focus { outline: none; }
`;

/**
 * Web only: styles every scrollbar in the app to match the current theme,
 * like WhatsApp Web's slim scrollbars, and removes the browser's outline
 * around focused text fields. Does nothing on phones.
 */
export function useWebScrollbars() {
  const colors = useWhatsAppColors();
  const thumb = mix(colors.accent, colors.background, 0.6);
  const hover = mix(colors.accent, colors.background, 0.35);

  useEffect(() => {
    if (Platform.OS !== "web" || typeof document === "undefined") return;
    if (!document.getElementById(STYLE_ID)) {
      const style = document.createElement("style");
      style.id = STYLE_ID;
      style.textContent = CSS;
      document.head.appendChild(style);
    }
    const root = document.documentElement.style;
    root.setProperty("--scrollbar-thumb", thumb);
    root.setProperty("--scrollbar-thumb-hover", hover);
  }, [thumb, hover]);
}
