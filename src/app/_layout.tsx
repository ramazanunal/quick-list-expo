import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useColorScheme } from "react-native";

import { VerifyEmailProvider } from "@/components/auth/verify-email";
import { ReminderAlert } from "@/components/reminder-alert";
import { AlertHost } from "@/components/ui/alert-host";
import { AppFrame } from "@/components/web/app-frame";
import { ListsProvider } from "@/data/lists-store";
import { AuthProvider, useAuth } from "@/lib/auth-provider";
import { SettingsProvider } from "@/lib/settings-provider";

// Keep the splash screen up until we know who is signed in and their theme.
SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const colorScheme = useColorScheme();

  return (
    <ThemeProvider value={colorScheme === "dark" ? DarkTheme : DefaultTheme}>
      {/* Dark clock and battery icons in light mode, light ones in dark mode. */}
      <StatusBar style="auto" />
      <AuthProvider>
        <RootNavigator />
      </AuthProvider>
    </ThemeProvider>
  );
}

function RootNavigator() {
  const { user, initializing } = useAuth();

  // The splash screen stays up until SettingsProvider has the user's theme.
  if (initializing) return null;

  return (
    // Keyed by user so each account starts with fresh data.
    <SettingsProvider key={user?.uid ?? "signed-out"}>
      <ListsProvider>
        <VerifyEmailProvider>
          <AppFrame signedIn={!!user}>
            <Stack screenOptions={{ headerShown: false }}>
              <Stack.Protected guard={!!user}>
                <Stack.Screen name="(tabs)" />
                <Stack.Screen name="lists/[id]/index" />
                <Stack.Screen name="lists/[id]/media" />
                <Stack.Screen name="calendar" />
                <Stack.Screen name="settings" />
              </Stack.Protected>
              <Stack.Protected guard={!user}>
                <Stack.Screen name="sign-in" />
              </Stack.Protected>
            </Stack>
          </AppFrame>
          {user && <ReminderAlert />}
          <AlertHost />
        </VerifyEmailProvider>
      </ListsProvider>
    </SettingsProvider>
  );
}
