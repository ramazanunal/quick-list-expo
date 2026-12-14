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

/** Widest the app gets; wider windows show more backdrop on both sides. */
const MAX_APP_WIDTH = 1400;
/** Gap around the app: a share of the window width, within these limits. */
const GAP = { min: 16, max: 56, share: 0.035 };
const SIDEBAR = { min: 320, max: 420, share: 0.32 };

/**
 * The app's box on wide web windows (null elsewhere), for pages shown over
 * everything, like the reminder alert, to match the app's size.
 */
export function useAppFrameBox() {
  const wide = useWideLayout();
  const { width, height } = useWindowDimensions();
  if (!wide) return null;
  const gap = frameGap(width);
  return {
    width: Math.min(width - gap * 2, MAX_APP_WIDTH),
    height: height - gap * 2,
  };
}

function frameGap(width: number) {
  return Math.round(Math.min(Math.max(width * GAP.share, GAP.min), GAP.max));
}

/**
 * WhatsApp Web's frame for wide web windows: the app centered over a
 * backdrop with an accent band along the top. Signed in, the lists stay in a
 * sidebar and the current page (a list, calendar, settings) fills the right.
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

  const gap = frameGap(width);
  const backdrop = mix(colors.background, "#000000", dark ? 0.35 : 0.12);
  const appWidth = Math.min(width - gap * 2, MAX_APP_WIDTH);
  const sidebar = Math.round(
    Math.min(Math.max(appWidth * SIDEBAR.share, SIDEBAR.min), SIDEBAR.max),
  );
  const activeListId = pathname.match(/^\/lists\/([^/]+)/)?.[1];

  return (
    <View style={[styles.backdrop, { backgroundColor: backdrop }]}>
      {!dark && (
        <View style={[styles.band, { backgroundColor: colors.accent }]} />
      )}
      <View
        style={[
          styles.app,
          {
            backgroundColor: colors.background,
            width: appWidth,
            marginVertical: gap,
          },
          !signedIn && styles.signIn,
        ]}
      >
        {signedIn ? (
          <>
            <View
              style={[
                styles.sidebar,
                { width: sidebar, borderRightColor: colors.divider },
              ]}
            >
              <ListHub activeListId={activeListId} />
            </View>
            <View style={styles.main}>{children}</View>
          </>
        ) : (
          <View style={styles.main}>{children}</View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, alignItems: "center" },
  band: { position: "absolute", top: 0, left: 0, right: 0, height: 127 },
  app: {
    flex: 1,
    flexDirection: "row",
    overflow: "hidden",
    borderRadius: 10,
    boxShadow: "0 6px 18px rgba(11, 20, 26, 0.12)",
  },
  // The sign-in page is a phone-sized card in the middle.
  signIn: { maxWidth: 480 },
  sidebar: { borderRightWidth: StyleSheet.hairlineWidth },
  main: { flex: 1 },
});
