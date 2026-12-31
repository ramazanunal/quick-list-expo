import { useState } from "react";
import {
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
import { Alert } from "@/lib/alert";
import { deleteAccount, reauthenticateWithPassword } from "@/lib/account";
import { useAuth } from "@/lib/auth-provider";
import { emailAuthErrorMessage } from "@/lib/email-auth";
import { reauthenticateWithGoogle } from "@/lib/google-sign-in";
import { useStrings } from "@/lib/i18n";

export default function DeleteAccountScreen() {
  const colors = useWhatsAppColors();
  const t = useStrings();
  const { profile } = useAuth();
  const { lists, groups } = useLists();
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  // Accounts with a password confirm with it; Google-only ones with Google.
  const usesPassword = profile?.providers.includes("password") ?? false;
  const canDelete = !usesPassword || password.length > 0;

  const itemCount = lists.reduce((sum, list) => sum + list.totalTasks, 0);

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
      Alert.alert(t.deleteAccount.failed, emailAuthErrorMessage(error));
      setBusy(false);
    }
  };

  const confirm = () =>
    Alert.alert(t.deleteAccount.confirmTitle, t.deleteAccount.confirmMessage, [
      { text: t.common.cancel, style: "cancel" },
      { text: t.common.delete, style: "destructive", onPress: run },
    ]);

  const consequences = [
    t.deleteAccount.deleteAccount(profile?.email ?? null),
    t.deleteAccount.eraseLists(lists.length, itemCount),
    t.deleteAccount.removeGroups(groups.length),
  ];

  return (
    <SettingsPage title={t.account.deleteAccount} scroll={false}>
      <KeyboardAvoidingView style={styles.flex} behavior="padding">
        <ScrollView
          contentContainerStyle={settingsStyles.form}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.warning}>
            <Icon name="info" color={colors.danger} />
            <Text style={[styles.warningTitle, { color: colors.danger }]}>
              {t.deleteAccount.willHeading}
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
              ? t.deleteAccount.confirmPassword
              : t.deleteAccount.confirmGoogle}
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
              usesPassword
                ? t.account.deleteAccount
                : t.deleteAccount.withGoogle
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
