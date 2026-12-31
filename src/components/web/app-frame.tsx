import { usePathname } from "expo-router";
import type { ReactNode } from "react";
import {
  StyleSheet,
  useColorScheme,
  useWindowDimensions,
  View,
} from "react-native";

import { ListHub } from "@/components/list-hub/list-hub";
import { useWebScrollbars } from "@/components/web/use-web-scrollbars";
import { mix } from "@/constants/app-styles";
import { useWhatsAppColors } from "@/constants/whatsapp";
import { useWideLayout } from "@/lib/wide-layout";

const SIDEBAR = { min: 320, max: 480, share: 0.32 };

/**
 * WhatsApp Web's layout for wide web windows. Signed in, the app fills the
 * window: the lists stay in a sidebar and the current page (a list, calendar,
 * settings) fills the right. Signed out, the sign-in page is a card over a
 * backdrop with an accent band along the top.
 * Phones and narrow windows get `children` unchanged.
 */
export function AppFrame({
  signedIn,
  children,
}: {
  signedIn: boolean;
  children: ReactNode;
}) {
  const wide = useWideLayout();
  // Themed scrollbars on the web, at every window size.
  useWebScrollbars();
  const colors = useWhatsAppColors();
  const dark = useColorScheme() === "dark";
  const { width } = useWindowDimensions();
  const pathname = usePathname();

  if (!wide) return <>{children}</>;

  if (!signedIn) {
    const backdrop = mix(colors.background, "#000000", dark ? 0.35 : 0.12);
    return (
      <View style={[styles.backdrop, { backgroundColor: backdrop }]}>
        {!dark && (
          <View style={[styles.band, { backgroundColor: colors.accent }]} />
        )}
        <View style={[styles.card, { backgroundColor: colors.background }]}>
          {children}
        </View>
      </View>
    );
  }

  const sidebar = Math.round(
    Math.min(Math.max(width * SIDEBAR.share, SIDEBAR.min), SIDEBAR.max),
  );
  const activeListId = pathname.match(/^\/lists\/([^/]+)/)?.[1];

  return (
    <View style={[styles.app, { backgroundColor: colors.background }]}>
      <View
        style={[
          styles.sidebar,
          { width: sidebar, borderRightColor: colors.divider },
        ]}
      >
        <ListHub
          activeListId={activeListId}
          creatingActive={pathname === "/"}
        />
      </View>
      <View style={styles.main}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  app: { flex: 1, flexDirection: "row", overflow: "hidden" },
  sidebar: { borderRightWidth: StyleSheet.hairlineWidth },
  main: { flex: 1, minWidth: 0 },
  backdrop: { flex: 1, alignItems: "center" },
  band: { position: "absolute", top: 0, left: 0, right: 0, height: 127 },
  // The sign-in page is a phone-sized card in the middle.
  card: {
    flex: 1,
    width: "100%",
    maxWidth: 480,
    marginVertical: 44,
    overflow: "hidden",
    borderRadius: 10,
    boxShadow: "0 6px 18px rgba(11, 20, 26, 0.12)",
  },
});
