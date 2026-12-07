import { useState } from "react";
import {
  Alert,
  KeyboardAvoidingView,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { PasswordInput } from "@/components/auth/password-input";
import {
  PrimaryButton,
  SettingsPage,
  settingsStyles,
} from "@/components/settings/settings-ui";
import { Icon } from "@/components/ui/icon";
import { useWhatsAppColors } from "@/constants/whatsapp";
import { useLists } from "@/data/lists-store";
import { deleteAccount, reauthenticateWithPassword } from "@/lib/account";
import { useAuth } from "@/lib/auth-provider";
import { emailAuthErrorMessage } from "@/lib/email-auth";
import { reauthenticateWithGoogle } from "@/lib/google-sign-in";

export default function DeleteAccountScreen() {
  const colors = useWhatsAppColors();
  const { profile } = useAuth();
  const { lists, groups } = useLists();
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  // Accounts with a password confirm with it; Google-only ones with Google.
  const usesPassword = profile?.providers.includes("password") ?? false;
  const canDelete = !usesPassword || password.length > 0;

  const itemCount = lists.reduce((sum, list) => sum + list.totalTasks, 0);
  const plural = (n: number, word: string) =>
    `${n} ${word}${n === 1 ? "" : "s"}`;

  const run = async () => {
    setBusy(true);
    try {
      // Firebase only deletes accounts that signed in very recently, so
      // confirm it's the user right before deleting anything.
      if (usesPassword) {
        await reauthenticateWithPassword(password);
      } else if (!(await reauthenticateWithGoogle())) {
        setBusy(false);
        return;
      }
      // On success the user is signed out and sees the sign-in screen.
      await deleteAccount();
    } catch (error) {
      console.warn("Delete account failed", error);
      Alert.alert("Couldn't delete account", emailAuthErrorMessage(error));
      setBusy(false);
    }
  };

  const confirm = () =>
    Alert.alert(
      "Delete your account?",
      "This can't be undone. Your lists can't be recovered afterwards.",
      [
        { text: "Cancel", style: "cancel" },
        { text: "Delete", style: "destructive", onPress: run },
      ],
    );

  const consequences = [
    `Delete your account${profile?.email ? ` (${profile.email})` : ""}`,
    `Erase ${plural(lists.length, "list")} with ${plural(itemCount, "item")}`,
    `Remove ${plural(groups.length, "group")} and your settings`,
  ];

  return (
    <SettingsPage title="Delete account" scroll={false}>
      <KeyboardAvoidingView style={styles.flex} behavior="padding">
        <ScrollView
          contentContainerStyle={settingsStyles.form}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.warning}>
            <Icon name="info" color={colors.danger} />
            <Text style={[styles.warningTitle, { color: colors.danger }]}>
              Deleting your account will:
            </Text>
          </View>
          {consequences.map((line) => (
            <Text
              key={line}
              style={[styles.bullet, { color: colors.headerText }]}
            >
              • {line}
            </Text>
          ))}

          <Text style={[styles.prompt, { color: colors.subText }]}>
            {usesPassword
              ? "To delete your account, confirm your password."
              : "To delete your account, confirm your Google account."}
          </Text>
          {usesPassword && (
            <PasswordInput
              returnKeyType="done"
              value={password}
              onChangeText={setPassword}
              onSubmitEditing={() => canDelete && confirm()}
            />
          )}
          <PrimaryButton
            title={
              usesPassword ? "Delete account" : "Confirm with Google and delete"
            }
            danger
            onPress={confirm}
            disabled={!canDelete}
            busy={busy}
          />
        </ScrollView>
      </KeyboardAvoidingView>
    </SettingsPage>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  warning: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 12,
  },
  warningTitle: { fontSize: 16, fontWeight: "600" },
  bullet: { fontSize: 15, lineHeight: 24, marginLeft: 36 },
  prompt: { fontSize: 14, lineHeight: 20, marginTop: 24, marginBottom: 12 },
});
