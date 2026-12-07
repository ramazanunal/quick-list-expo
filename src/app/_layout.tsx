import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { useEffect } from "react";
import { useColorScheme } from "react-native";

import { ListsProvider } from "@/data/lists-store";
import { AuthProvider, useAuth } from "@/lib/auth-provider";
import { SettingsProvider } from "@/lib/settings-provider";

// Keep the splash screen up until we know whether someone is signed in.
SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const colorScheme = useColorScheme();

  return (
    <ThemeProvider value={colorScheme === "dark" ? DarkTheme : DefaultTheme}>
      <AuthProvider>
        <RootNavigator />
      </AuthProvider>
    </ThemeProvider>
  );
}

function RootNavigator() {
  const { user, initializing } = useAuth();

  useEffect(() => {
    if (!initializing) SplashScreen.hide();
  }, [initializing]);

  if (initializing) return null;

  return (
    // Keyed by user so each account starts with fresh data.
    <SettingsProvider key={user?.uid ?? "signed-out"}>
      <ListsProvider>
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Protected guard={!!user}>
            <Stack.Screen name="index" />
            <Stack.Screen name="lists/[id]/index" />
            <Stack.Screen name="lists/[id]/media" />
            <Stack.Screen name="calendar" />
            <Stack.Screen name="settings" />
          </Stack.Protected>
          <Stack.Protected guard={!user}>
            <Stack.Screen name="sign-in" />
          </Stack.Protected>
        </Stack>
      </ListsProvider>
    </SettingsProvider>
  );
}
