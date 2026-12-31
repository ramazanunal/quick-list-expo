import { Image } from "expo-image";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { openLink } from "@/components/chat/open-link";
import { Icon } from "@/components/ui/icon";
import { useChatColors } from "@/lib/chat-theme";
import { hostname, type LinkPreview } from "@/lib/links";

type LinkPreviewCardProps = {
  link: LinkPreview;
  /** When true (e.g. while selecting), taps go to onPress instead. */
  disabled?: boolean;
  onPress?: () => void;
  onLongPress?: () => void;
};

/** WhatsApp-style preview: site icon, title, description and domain. */
export function LinkPreviewCard({
  link,
  disabled,
  onPress,
  onLongPress,
}: LinkPreviewCardProps) {
  const chat = useChatColors();
  const [iconFailed, setIconFailed] = useState(false);
  const domain = hostname(link.url);
  const title = link.title ?? link.siteName;

  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`${link.title ?? domain}, ${domain}`}
      onPress={() => (disabled ? onPress?.() : openLink(link.url))}
      onLongPress={onLongPress}
      delayLongPress={300}
      style={({ pressed }) => [
        styles.card,
        { backgroundColor: chat.bubbleCard, borderLeftColor: chat.link },
        pressed && !disabled && styles.pressed,
      ]}
    >
      <View style={[styles.iconBox, { backgroundColor: chat.bubbleCard }]}>
        {link.icon && !iconFailed ? (
          <Image
            source={link.icon}
            style={styles.icon}
            contentFit="contain"
            onError={() => setIconFailed(true)}
            accessibilityIgnoresInvertColors
          />
        ) : (
          <Icon name="globe" size={26} color={chat.link} />
        )}
      </View>

      <View style={styles.text}>
        <Text
          numberOfLines={2}
          style={[styles.title, { color: chat.bubbleText }]}
        >
          {title ?? domain}
        </Text>
        {link.description && (
          <Text
            numberOfLines={2}
            style={[styles.description, { color: chat.bubbleMeta }]}
          >
            {link.description}
          </Text>
        )}
        {/* Without a title, the line above already shows the domain. */}
        {title && (
          <Text numberOfLines={1} style={[styles.domain, { color: chat.link }]}>
            {domain}
          </Text>
        )}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 10,
    borderLeftWidth: 3,
    padding: 8,
    marginBottom: 6,
    gap: 10,
  },
  pressed: { opacity: 0.7 },
  iconBox: {
    width: 52,
    height: 52,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  icon: { width: 36, height: 36 },
  text: { flex: 1, minWidth: 0 },
  title: { fontSize: 14, fontWeight: "600", lineHeight: 19 },
  description: { fontSize: 13, lineHeight: 17, marginTop: 2 },
  domain: { fontSize: 12, fontWeight: "500", marginTop: 3 },
});
