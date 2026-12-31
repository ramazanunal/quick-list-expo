import { useMemo } from "react";
import { StyleSheet, Text, type StyleProp, type TextStyle } from "react-native";

import { openLink } from "@/components/chat/open-link";
import { shortUrl, splitLinks } from "@/lib/links";

type LinkifiedTextProps = {
  text: string;
  style?: StyleProp<TextStyle>;
  /** Color for links, e.g. the theme's link color. */
  linkColor?: string;
  /** When true (e.g. while selecting), links don't open on tap. */
  disabled?: boolean;
  onPress?: () => void;
  onLongPress?: () => void;
};

/** Text where URLs show short, in the link color, and open on tap. */
export function LinkifiedText({
  text,
  style,
  linkColor,
  disabled,
  onPress,
  onLongPress,
}: LinkifiedTextProps) {
  const parts = useMemo(() => splitLinks(text), [text]);

  return (
    <Text style={style}>
      {parts.map((part, index) =>
        part.url ? (
          <Text
            key={index}
            accessibilityRole="link"
            accessibilityLabel={part.url}
            onPress={() => (disabled ? onPress?.() : openLink(part.url!))}
            onLongPress={onLongPress}
            style={[styles.link, linkColor ? { color: linkColor } : null]}
          >
            {shortUrl(part.text)}
          </Text>
        ) : (
          part.text
        ),
      )}
    </Text>
  );
}

const styles = StyleSheet.create({
  link: { fontWeight: "500" },
});
