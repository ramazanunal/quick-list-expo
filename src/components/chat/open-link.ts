import { Alert, Linking } from "react-native";

/** Opens a link in the phone's default browser (or the app that owns it). */
export async function openLink(url: string) {
  try {
    await Linking.openURL(url);
  } catch {
    Alert.alert("Couldn't open link", url);
  }
}
