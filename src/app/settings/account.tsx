import { router } from "expo-router";
import { Alert } from "react-native";

import {
  Divider,
  Footnote,
  SectionTitle,
  SettingRow,
  SettingsPage,
} from "@/components/settings/settings-ui";
import { useAuth } from "@/lib/auth-provider";
import { signOut } from "@/lib/google-sign-in";

const PROVIDER_NAMES: Record<string, string> = {
  password: "Email and password",
  "google.com": "Google",
};

export default function AccountScreen() {
  const { profile } = useAuth();
  const providers = profile?.providers ?? [];
  const hasPassword = providers.includes("password");

  const confirmSignOut = () => {
    Alert.alert("Sign out?", "Your lists stay saved in your account.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Sign out",
        style: "destructive",
        onPress: () =>
          signOut().catch((error) => {
            console.warn("Sign out failed", error);
            Alert.alert("Couldn't sign out", "Please try again.");
          }),
      },
    ]);
  };

  return (
    <SettingsPage title="Account">
      <SectionTitle>Sign-in</SectionTitle>
      <SettingRow
        icon="mail"
        title="Email address"
        subtitle={profile?.email ?? "No email"}
      />
      <SettingRow
        icon="key"
        title="Sign-in methods"
        subtitle={
          providers.map((id) => PROVIDER_NAMES[id] ?? id).join(", ") ||
          "Unknown"
        }
      />
      {hasPassword ? (
        <SettingRow
          icon="lock"
          title="Change password"
          onPress={() => router.push("/settings/change-password")}
        />
      ) : (
        <Footnote>
          {
            "You sign in with Google, so there's no Quick List password to change."
          }
        </Footnote>
      )}

      <Divider />

      <SettingRow icon="logout" title="Sign out" onPress={confirmSignOut} />
      <SettingRow
        icon="deleteAccount"
        title="Delete account"
        danger
        onPress={() => router.push("/settings/delete-account")}
      />
    </SettingsPage>
  );
}
