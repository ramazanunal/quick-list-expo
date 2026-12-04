import { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { useWhatsAppColors } from "@/constants/whatsapp";
import { signInWithGoogle } from "@/lib/google-sign-in";

export default function SignIn() {
  const colors = useWhatsAppColors();
  const [busy, setBusy] = useState(false);

  const onSignIn = async () => {
    setBusy(true);
    try {
      // On success the root layout switches to the home screen by itself.
      await signInWithGoogle();
    } catch (error) {
      console.warn("Google sign-in failed", error);
      Alert.alert(
        "Couldn't sign in",
        error instanceof Error ? error.message : "Please try again.",
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView
      style={[styles.container, { backgroundColor: colors.background }]}
    >
      <View style={styles.hero}>
        <View style={[styles.logo, { backgroundColor: colors.chipSelected }]}>
          <Text style={styles.logoIcon}>📝</Text>
        </View>
        <Text style={[styles.title, { color: colors.headerText }]}>
          Welcome to Quick List
        </Text>
        <Text style={[styles.subtitle, { color: colors.subText }]}>
          Your lists, synced across all your devices. Sign in to get started.
        </Text>
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled: busy, busy }}
        disabled={busy}
        onPress={onSignIn}
        style={({ pressed }) => [
          styles.button,
          { backgroundColor: colors.accent },
          (pressed || busy) && styles.pressed,
        ]}
      >
        {busy ? (
          <ActivityIndicator color={colors.badgeText} />
        ) : (
          <>
            <View style={styles.googleBadge}>
              <Text style={styles.googleG}>G</Text>
            </View>
            <Text style={[styles.buttonText, { color: colors.badgeText }]}>
              Continue with Google
            </Text>
          </>
        )}
      </Pressable>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 24,
    paddingBottom: 24,
  },
  hero: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  logo: {
    width: 112,
    height: 112,
    borderRadius: 56,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 32,
  },
  logoIcon: { fontSize: 52 },
  title: {
    fontSize: 26,
    fontWeight: "700",
    textAlign: "center",
    marginBottom: 12,
  },
  subtitle: {
    fontSize: 15,
    lineHeight: 22,
    textAlign: "center",
    maxWidth: 300,
  },
  button: {
    height: 52,
    borderRadius: 26,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  pressed: { opacity: 0.8 },
  googleBadge: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  googleG: { color: "#4285F4", fontSize: 16, fontWeight: "700" },
  buttonText: { fontSize: 16, fontWeight: "600" },
});
