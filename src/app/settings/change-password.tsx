import { router } from "expo-router";
import { useRef, useState } from "react";
import {
  Alert,
  KeyboardAvoidingView,
  ScrollView,
  StyleSheet,
  Text,
  type TextInputInstance,
} from "react-native";

import { PasswordInput, PasswordRules } from "@/components/auth/password-input";
import {
  PrimaryButton,
  SettingsPage,
  settingsStyles,
} from "@/components/settings/settings-ui";
import { useWhatsAppColors } from "@/constants/whatsapp";
import { changePassword } from "@/lib/account";
import { emailAuthErrorMessage, isStrongPassword } from "@/lib/email-auth";

export default function ChangePasswordScreen() {
  const colors = useWhatsAppColors();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const nextRef = useRef<TextInputInstance>(null);
  const confirmRef = useRef<TextInputInstance>(null);

  const mismatch = confirm.length > 0 && confirm !== next;
  const sameAsOld = next.length > 0 && next === current;
  const canSave =
    current.length > 0 &&
    isStrongPassword(next) &&
    confirm === next &&
    !sameAsOld;

  const save = async () => {
    if (!canSave || busy) return;
    setBusy(true);
    try {
      await changePassword(current, next);
      Alert.alert("Password changed", "Use your new password next time.");
      router.back();
    } catch (error) {
      Alert.alert("Couldn't change password", emailAuthErrorMessage(error));
      setBusy(false);
    }
  };

  return (
    <SettingsPage title="Change password" scroll={false}>
      <KeyboardAvoidingView style={styles.flex} behavior="padding">
        <ScrollView
          contentContainerStyle={settingsStyles.form}
          keyboardShouldPersistTaps="handled"
        >
          <Text style={[styles.intro, { color: colors.subText }]}>
            Enter your current password, then choose a new one.
          </Text>
          <PasswordInput
            placeholder="Current password"
            returnKeyType="next"
            submitBehavior="submit"
            value={current}
            onChangeText={setCurrent}
            onSubmitEditing={() => nextRef.current?.focus()}
          />
          <PasswordInput
            ref={nextRef}
            isNew
            placeholder="New password"
            returnKeyType="next"
            submitBehavior="submit"
            value={next}
            onChangeText={setNext}
            onSubmitEditing={() => confirmRef.current?.focus()}
          />
          <PasswordRules password={next} />
          <PasswordInput
            ref={confirmRef}
            isNew
            placeholder="Confirm new password"
            returnKeyType="done"
            value={confirm}
            onChangeText={setConfirm}
            onSubmitEditing={save}
          />
          {(mismatch || sameAsOld) && (
            <Text style={[styles.error, { color: colors.danger }]}>
              {sameAsOld
                ? "The new password must be different from the current one."
                : "The passwords don't match."}
            </Text>
          )}
          <PrimaryButton
            title="Change password"
            onPress={save}
            disabled={!canSave}
            busy={busy}
          />
        </ScrollView>
      </KeyboardAvoidingView>
    </SettingsPage>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  intro: { fontSize: 14, lineHeight: 20, marginBottom: 16 },
  error: { fontSize: 13, marginTop: -4, marginBottom: 12 },
});
