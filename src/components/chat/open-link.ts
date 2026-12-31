import { Linking } from "react-native";

import { Alert } from "@/lib/alert";
import { getStrings } from "@/lib/i18n";

/** Opens a link in the phone's default browser (or the app that owns it). */
export async function openLink(url: string) {
  try {
    await Linking.openURL(url);
  } catch {
    Alert.alert(getStrings().media.openLinkFailed, url);
  }
}
