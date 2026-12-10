import { useMemo } from "react";
import { StyleSheet, Text, type StyleProp, type TextStyle } from "react-native";

import { openLink } from "@/components/chat/open-link";
import { splitLinks } from "@/lib/links";

type LinkifiedTextProps = {
  text: string;
  style?: StyleProp<TextStyle>;
  /** When true (e.g. while selecting), links don't open on tap. */
  disabled?: boolean;
  onPress?: () => void;
  onLongPress?: () => void;
};

/** Text where URLs are underlined and open on tap. */
export function LinkifiedText({
  text,
  style,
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
            onPress={() => (disabled ? onPress?.() : openLink(part.url!))}
            onLongPress={onLongPress}
            // Same color as the text around it, just underlined.
            style={styles.link}
          >
            {part.text}
          </Text>
        ) : (
          part.text
        ),
      )}
    </Text>
  );
}

const styles = StyleSheet.create({
  link: { textDecorationLine: "underline" },
});
