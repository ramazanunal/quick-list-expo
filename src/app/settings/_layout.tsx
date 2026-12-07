import { Stack } from "expo-router";

/** Settings and its sub pages, each drawing its own WhatsApp-style header. */
export default function SettingsLayout() {
  return <Stack screenOptions={{ headerShown: false }} />;
}
