import { Platform, Switch, type SwitchProps } from "react-native";

import { mix } from "@/constants/app-styles";
import { useWhatsAppColors } from "@/constants/whatsapp";

/** Android's light gray "off" thumb. */
const OFF_THUMB = "#ECECEC";

/**
 * A Switch in the current theme's accent color. Android otherwise draws the
 * "on" thumb in its own fixed green, whatever style the user picked.
 */
export function ThemedSwitch(props: Omit<SwitchProps, "trackColor">) {
  const colors = useWhatsAppColors();
  const android = Platform.OS === "android";
  return (
    <Switch
      {...props}
      trackColor={{
        false: android
          ? mix(colors.subText, colors.background, 0.5)
          : undefined,
        true: android
          ? mix(colors.accent, colors.background, 0.5)
          : colors.accent,
      }}
      // iOS keeps its white thumb; Android shows the accent when on.
      thumbColor={
        android ? (props.value ? colors.accent : OFF_THUMB) : undefined
      }
    />
  );
}
