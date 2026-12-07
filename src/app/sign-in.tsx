import { useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  type TextInputInstance,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { PasswordInput, PasswordRules } from "@/components/auth/password-input";
import { useWhatsAppColors } from "@/constants/whatsapp";
import {
  emailAuthErrorMessage,
  isStrongPassword,
  resetPassword,
  signInWithEmail,
  signUpWithEmail,
} from "@/lib/email-auth";
import { signInWithGoogle } from "@/lib/google-sign-in";

type Mode = "sign-in" | "sign-up";
type Busy = "email" | "google" | null;

export default function SignIn() {
  const colors = useWhatsAppColors();
  const [mode, setMode] = useState<Mode>("sign-in");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState<Busy>(null);
  const emailRef = useRef<TextInputInstance>(null);
  const passwordRef = useRef<TextInputInstance>(null);

  const signingUp = mode === "sign-up";
  // Signing in accepts any password, so accounts made under older, looser
  // rules still work; only new passwords must meet PASSWORD_RULES.
  const canSubmit =
    email.trim().length > 0 &&
    (signingUp ? isStrongPassword(password) : password.length > 0);

  // On success the root layout switches to the home screen by itself.
  const onEmailSubmit = async () => {
    if (!canSubmit || busy) return;
    setBusy("email");
    try {
      if (signingUp) await signUpWithEmail(name, email, password);
      else await signInWithEmail(email, password);
    } catch (error) {
      Alert.alert(
        signingUp ? "Couldn't create account" : "Couldn't sign in",
        emailAuthErrorMessage(error),
      );
      setBusy(null);
    }
  };

  const onGoogleSignIn = async () => {
    setBusy("google");
    try {
      await signInWithGoogle();
    } catch (error) {
      console.warn("Google sign-in failed", error);
      Alert.alert(
        "Couldn't sign in",
        error instanceof Error ? error.message : "Please try again.",
      );
    } finally {
      setBusy(null);
    }
  };

  const onForgotPassword = async () => {
    if (!email.trim()) {
      Alert.alert("Reset password", "Enter your email address first.");
      emailRef.current?.focus();
      return;
    }
    try {
      await resetPassword(email);
      Alert.alert(
        "Check your email",
        `If an account exists for ${email.trim()}, we sent a link to reset its password.`,
      );
    } catch (error) {
      Alert.alert("Couldn't send reset email", emailAuthErrorMessage(error));
    }
  };

  const inputStyle = [
    styles.input,
    { backgroundColor: colors.search, color: colors.headerText },
  ];

  return (
    <SafeAreaView
      style={[styles.container, { backgroundColor: colors.background }]}
    >
      <KeyboardAvoidingView style={styles.container} behavior="padding">
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.hero}>
            <View
              style={[styles.logo, { backgroundColor: colors.chipSelected }]}
            >
              <Text style={styles.logoIcon}>📝</Text>
            </View>
            <Text style={[styles.title, { color: colors.headerText }]}>
              Welcome to Quick List
            </Text>
            <Text style={[styles.subtitle, { color: colors.subText }]}>
              Your lists, synced across all your devices.
            </Text>
          </View>

          <View
            accessibilityRole="tablist"
            style={[styles.segments, { backgroundColor: colors.chip }]}
          >
            {(["sign-in", "sign-up"] as const).map((value) => {
              const active = mode === value;
              return (
                <Pressable
                  key={value}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: active }}
                  onPress={() => setMode(value)}
                  style={[
                    styles.segment,
                    active && { backgroundColor: colors.chipSelected },
                  ]}
                >
                  <Text
                    style={[
                      styles.segmentText,
                      {
                        color: active
                          ? colors.chipTextSelected
                          : colors.chipText,
                      },
                    ]}
                  >
                    {value === "sign-in" ? "Sign in" : "Sign up"}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {signingUp && (
            <TextInput
              accessibilityLabel="Name"
              placeholder="Name (optional)"
              placeholderTextColor={colors.subText}
              autoComplete="name"
              textContentType="name"
              returnKeyType="next"
              submitBehavior="submit"
              value={name}
              onChangeText={setName}
              onSubmitEditing={() => emailRef.current?.focus()}
              style={inputStyle}
            />
          )}
          <TextInput
            ref={emailRef}
            accessibilityLabel="Email"
            placeholder="Email"
            placeholderTextColor={colors.subText}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            keyboardType="email-address"
            textContentType="emailAddress"
            returnKeyType="next"
            submitBehavior="submit"
            value={email}
            onChangeText={setEmail}
            onSubmitEditing={() => passwordRef.current?.focus()}
            style={inputStyle}
          />
          <PasswordInput
            ref={passwordRef}
            isNew={signingUp}
            returnKeyType="go"
            value={password}
            onChangeText={setPassword}
            onSubmitEditing={onEmailSubmit}
          />

          {signingUp && <PasswordRules password={password} />}

          <Pressable
            accessibilityRole="button"
            accessibilityState={{
              disabled: !canSubmit || !!busy,
              busy: busy === "email",
            }}
            disabled={!canSubmit || !!busy}
            onPress={onEmailSubmit}
            style={({ pressed }) => [
              styles.button,
              { backgroundColor: colors.accent },
              (pressed || !canSubmit || !!busy) && styles.dimmed,
            ]}
          >
            {busy === "email" ? (
              <ActivityIndicator color={colors.badgeText} />
            ) : (
              <Text style={[styles.buttonText, { color: colors.badgeText }]}>
                {signingUp ? "Create account" : "Sign in"}
              </Text>
            )}
          </Pressable>

          {!signingUp && (
            <Pressable
              accessibilityRole="button"
              hitSlop={8}
              onPress={onForgotPassword}
              style={styles.forgot}
            >
              <Text style={[styles.forgotText, { color: colors.accent }]}>
                Forgot password?
              </Text>
            </Pressable>
          )}

          <View style={styles.divider}>
            <View style={[styles.line, { backgroundColor: colors.divider }]} />
            <Text style={[styles.dividerText, { color: colors.subText }]}>
              or
            </Text>
            <View style={[styles.line, { backgroundColor: colors.divider }]} />
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityState={{ disabled: !!busy, busy: busy === "google" }}
            disabled={!!busy}
            onPress={onGoogleSignIn}
            style={({ pressed }) => [
              styles.button,
              styles.googleButton,
              { borderColor: colors.divider },
              (pressed || !!busy) && styles.dimmed,
            ]}
          >
            {busy === "google" ? (
              <ActivityIndicator color={colors.accent} />
            ) : (
              <>
                <View style={styles.googleBadge}>
                  <Text style={styles.googleG}>G</Text>
                </View>
                <Text style={[styles.buttonText, { color: colors.headerText }]}>
                  Continue with Google
                </Text>
              </>
            )}
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: {
    flexGrow: 1,
    justifyContent: "center",
    paddingHorizontal: 24,
    paddingVertical: 24,
  },
  hero: {
    alignItems: "center",
    marginBottom: 28,
  },
  logo: {
    width: 88,
    height: 88,
    borderRadius: 44,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 20,
  },
  logoIcon: { fontSize: 42 },
  title: {
    fontSize: 26,
    fontWeight: "700",
    textAlign: "center",
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 15,
    lineHeight: 22,
    textAlign: "center",
    maxWidth: 300,
  },
  segments: {
    flexDirection: "row",
    borderRadius: 22,
    padding: 4,
    marginBottom: 16,
  },
  segment: {
    flex: 1,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  segmentText: { fontSize: 15, fontWeight: "600" },
  input: {
    height: 50,
    borderRadius: 12,
    paddingHorizontal: 16,
    fontSize: 16,
    marginBottom: 12,
  },
  button: {
    height: 52,
    borderRadius: 26,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  dimmed: { opacity: 0.7 },
  buttonText: { fontSize: 16, fontWeight: "600" },
  forgot: {
    alignSelf: "center",
    marginTop: 14,
  },
  forgotText: { fontSize: 14, fontWeight: "600" },
  divider: {
    flexDirection: "row",
    alignItems: "center",
    marginVertical: 20,
  },
  line: { flex: 1, height: StyleSheet.hairlineWidth },
  dividerText: { marginHorizontal: 12, fontSize: 14 },
  googleButton: {
    borderWidth: 1,
  },
  googleBadge: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
    boxShadow: "0 1px 2px rgba(0, 0, 0, 0.2)",
  },
  googleG: { color: "#4285F4", fontSize: 16, fontWeight: "700" },
});
