import { useMemo } from "react";
import { Text, type StyleProp, type TextStyle } from "react-native";

import { openLink } from "@/components/chat/open-link";
import { useWhatsAppColors } from "@/constants/whatsapp";
import { splitLinks } from "@/lib/links";

type LinkifiedTextProps = {
  text: string;
  style?: StyleProp<TextStyle>;
  /** When true (e.g. while selecting), links don't open on tap. */
  disabled?: boolean;
  onPress?: () => void;
  onLongPress?: () => void;
};

/** Text where URLs are blue, underlined and open on tap. */
export function LinkifiedText({
  text,
  style,
  disabled,
  onPress,
  onLongPress,
}: LinkifiedTextProps) {
  const colors = useWhatsAppColors();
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
            style={{ color: colors.link, textDecorationLine: "underline" }}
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
