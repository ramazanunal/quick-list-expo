import { router } from "expo-router";

import { useVerifyEmail } from "@/components/auth/verify-email";
import {
  Divider,
  Footnote,
  SectionTitle,
  SettingRow,
  SettingsPage,
} from "@/components/settings/settings-ui";
import { Alert } from "@/lib/alert";
import { useAuth } from "@/lib/auth-provider";
import { signOut } from "@/lib/google-sign-in";
import { useStrings } from "@/lib/i18n";

export default function AccountScreen() {
  const { profile } = useAuth();
  const { unverified, openVerify } = useVerifyEmail();
  const providers = profile?.providers ?? [];
  const hasPassword = providers.includes("password");
  const t = useStrings();
  const providerNames: Record<string, string> = {
    password: t.account.emailAndPassword,
    "google.com": "Google",
  };

  const confirmSignOut = () => {
    Alert.alert(t.account.signOutTitle, t.account.signOutMessage, [
      { text: t.common.cancel, style: "cancel" },
      {
        text: t.account.signOut,
        style: "destructive",
        onPress: () =>
          signOut().catch((error) => {
            console.warn("Sign out failed", error);
            Alert.alert(t.account.signOutFailed, t.common.tryAgain);
          }),
      },
    ]);
  };

  return (
    <SettingsPage title={t.account.title}>
      <SectionTitle>{t.account.signIn}</SectionTitle>
      <SettingRow
        icon="mail"
        title={t.account.emailAddress}
        subtitle={
          unverified
            ? `${profile?.email} · ${t.verifyEmail.notVerified}`
            : (profile?.email ?? t.account.noEmail)
        }
        onPress={unverified ? openVerify : undefined}
      />
      <SettingRow
        icon="key"
        title={t.account.signInMethods}
        subtitle={
          providers.map((id) => providerNames[id] ?? id).join(", ") ||
          t.account.unknown
        }
      />
      {hasPassword ? (
        <SettingRow
          icon="lock"
          title={t.account.changePassword}
          onPress={() => router.push("/settings/change-password")}
        />
      ) : (
        <Footnote>{t.account.googleOnly}</Footnote>
      )}

      <Divider />

      <SettingRow
        icon="logout"
        title={t.account.signOut}
        onPress={confirmSignOut}
      />
      <SettingRow
        icon="deleteAccount"
        title={t.account.deleteAccount}
        danger
        onPress={() => router.push("/settings/delete-account")}
      />
    </SettingsPage>
  );
}
