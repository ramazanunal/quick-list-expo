import * as WebBrowser from "expo-web-browser";
import { Alert, Linking } from "react-native";

/** Opens a link in the in-app browser, falling back to the system browser. */
export async function openLink(url: string) {
  try {
    await WebBrowser.openBrowserAsync(url);
  } catch {
    try {
      await Linking.openURL(url);
    } catch {
      Alert.alert("Couldn't open link", url);
    }
  }
}
