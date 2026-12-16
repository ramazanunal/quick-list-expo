import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  AppState,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import { PasswordInput } from "@/components/auth/password-input";
import { PrimaryButton } from "@/components/settings/settings-ui";
import { Icon } from "@/components/ui/icon";
import { useWhatsAppColors } from "@/constants/whatsapp";
import { useAuth } from "@/lib/auth-provider";
import { emailAuthErrorMessage } from "@/lib/email-auth";
import {
  checkEmailVerified,
  getLastSent,
  RESEND_WAIT,
  sendEmailChangeLink,
  sendVerificationLink,
} from "@/lib/email-verification";
import { useStrings } from "@/lib/i18n";

/** How often to check while the dialog is open. */
const CHECK_EVERY = 5000;

type VerifyEmail = {
  /** The signed-in user's address hasn't been verified yet. */
  unverified: boolean;
  /** Opens the verify dialog. */
  openVerify: () => void;
  /**
   * For anything that uploads files: true if allowed, otherwise opens the
   * verify dialog and returns false.
   */
  requireVerified: () => boolean;
};

const VerifyEmailContext = createContext<VerifyEmail>({
  unverified: false,
  openVerify: () => {},
  requireVerified: () => true,
});

export function useVerifyEmail() {
  return useContext(VerifyEmailContext);
}

/** Holds the one verify dialog, and notices when the link was opened. */
export function VerifyEmailProvider({ children }: { children: ReactNode }) {
  const { user, profile, refreshUser } = useAuth();
  const [open, setOpen] = useState(false);
  const unverified = !!user && !!profile?.email && !profile.emailVerified;

  /** Resolves true once verified, which also hides the bar. */
  const check = useCallback(async () => {
    const verified = await checkEmailVerified();
    if (verified) refreshUser();
    return verified;
  }, [refreshUser]);

  // The link opens in the browser: check again on coming back to the app.
  useEffect(() => {
    if (!unverified) return;
    const subscription = AppState.addEventListener("change", (state) => {
      // Offline, or signed out meanwhile: nothing to do until next time.
      if (state === "active") check().catch(() => {});
    });
    return () => subscription.remove();
  }, [unverified, check]);

  const openVerify = useCallback(() => {
    // iOS can't show a modal while another (the attach menu) is closing.
    if (Platform.OS === "ios") setTimeout(() => setOpen(true), 350);
    else setOpen(true);
  }, []);

  const value = useMemo<VerifyEmail>(
    () => ({
      unverified,
      openVerify,
      requireVerified: () => {
        if (unverified) openVerify();
        return !unverified;
      },
    }),
    [unverified, openVerify],
  );

  const close = () => setOpen(false);

  return (
    <VerifyEmailContext.Provider value={value}>
      {children}
      <Modal
        visible={open && !!user}
        transparent
        animationType="fade"
        onRequestClose={close}
      >
        {open && !!user && (
          <VerifyDialog
            email={profile?.email ?? ""}
            verified={!unverified}
            canChangeEmail={!!profile?.providers.includes("password")}
            check={check}
            onClose={close}
          />
        )}
      </Modal>
    </VerifyEmailContext.Provider>
  );
}

function VerifyDialog({
  email,
  verified,
  canChangeEmail,
  check,
  onClose,
}: {
  email: string;
  verified: boolean;
  canChangeEmail: boolean;
  check: () => Promise<boolean>;
  onClose: () => void;
}) {
  const colors = useWhatsAppColors();
  const t = useStrings();
  const [sent, setSent] = useState(getLastSent);
  const [changing, setChanging] = useState(false);
  const [newEmail, setNewEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  // Shown in the dialog: React Native's Alert does nothing on the web.
  const [error, setError] = useState("");

  // For the "send again" countdown.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const wait = sent
    ? Math.max(0, Math.ceil((sent.at + RESEND_WAIT - now) / 1000))
    : 0;

  // The link may be opened on another device, so keep checking while open.
  useEffect(() => {
    if (verified) return;
    const quietCheck = () => {
      check().catch(() => {});
    };
    quietCheck();
    const timer = setInterval(quietCheck, CHECK_EVERY);
    return () => clearInterval(timer);
  }, [verified, check]);

  const run = async (action: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (e) {
      setError(emailAuthErrorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const send = () =>
    run(async () => {
      await sendVerificationLink();
      setSent(getLastSent());
      setNow(Date.now());
    });

  const sendChange = () =>
    run(async () => {
      await sendEmailChangeLink(newEmail, password);
      setSent(getLastSent());
      setNow(Date.now());
      setPassword("");
      setChanging(false);
    });

  const checkNow = () =>
    run(async () => {
      if (!(await check())) setError(t.verifyEmail.notYet);
    });

  const showChange = (show: boolean) => {
    setError("");
    setPassword("");
    setChanging(show);
  };

  const title = verified
    ? t.verifyEmail.verified
    : changing
      ? t.verifyEmail.change
      : t.verifyEmail.title;
  const message = verified
    ? t.verifyEmail.verifiedHint
    : changing
      ? t.verifyEmail.changeHint
      : !sent
        ? t.verifyEmail.explain(email)
        : sent.changesEmail
          ? t.verifyEmail.changeSent(sent.email)
          : t.verifyEmail.sentTo(sent.email);

  return (
    <KeyboardAvoidingView style={styles.flex} behavior="padding">
      <Pressable
        accessibilityLabel={t.common.close}
        style={styles.backdrop}
        onPress={onClose}
      >
        {/* Stops taps inside the card from closing the dialog. */}
        <Pressable style={[styles.card, { backgroundColor: colors.header }]}>
          <View
            style={[styles.circle, { backgroundColor: colors.chipSelected }]}
          >
            <Icon
              name={verified ? "check" : "mail"}
              size={28}
              color={colors.chipTextSelected}
            />
          </View>
          <Text
            accessibilityRole="header"
            style={[styles.title, { color: colors.headerText }]}
          >
            {title}
          </Text>
          <Text style={[styles.message, { color: colors.subText }]}>
            {message}
          </Text>

          {changing && !verified && (
            <View>
              <TextInput
                autoFocus
                accessibilityLabel={t.verifyEmail.newEmail}
                placeholder={t.verifyEmail.newEmail}
                placeholderTextColor={colors.subText}
                value={newEmail}
                onChangeText={setNewEmail}
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="email"
                keyboardType="email-address"
                style={[
                  styles.input,
                  { backgroundColor: colors.search, color: colors.headerText },
                ]}
              />
              <PasswordInput
                placeholder={t.changePassword.current}
                value={password}
                onChangeText={setPassword}
                returnKeyType="done"
                onSubmitEditing={() => {
                  if (newEmail.trim() && password) sendChange();
                }}
              />
            </View>
          )}

          {error && !verified ? (
            <Text
              accessibilityLiveRegion="polite"
              style={[styles.error, { color: colors.danger }]}
            >
              {error}
            </Text>
          ) : null}

          {verified ? (
            <PrimaryButton title={t.common.done} onPress={onClose} />
          ) : changing ? (
            <>
              <PrimaryButton
                title={t.verifyEmail.send}
                onPress={sendChange}
                disabled={!newEmail.trim() || !password}
                busy={busy}
              />
              <LinkButton
                label={t.common.back}
                disabled={busy}
                onPress={() => showChange(false)}
              />
            </>
          ) : (
            <>
              <PrimaryButton
                title={sent ? t.verifyEmail.opened : t.verifyEmail.send}
                onPress={sent ? checkNow : send}
                busy={busy}
              />
              {sent && (
                <LinkButton
                  label={
                    wait > 0
                      ? t.verifyEmail.sendAgainIn(wait)
                      : t.verifyEmail.sendAgain
                  }
                  disabled={wait > 0 || busy}
                  // A link that changes the email needs the password again.
                  onPress={sent.changesEmail ? () => showChange(true) : send}
                />
              )}
              {canChangeEmail && (
                <LinkButton
                  label={t.verifyEmail.change}
                  disabled={busy}
                  onPress={() => showChange(true)}
                />
              )}
              <LinkButton label={t.common.close} onPress={onClose} />
            </>
          )}
        </Pressable>
      </Pressable>
    </KeyboardAvoidingView>
  );
}

function LinkButton({
  label,
  disabled,
  onPress,
}: {
  label: string;
  disabled?: boolean;
  onPress: () => void;
}) {
  const colors = useWhatsAppColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.link, pressed && styles.pressed]}
    >
      <Text
        style={[
          styles.linkText,
          { color: disabled ? colors.subText : colors.accent },
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

/** Bar above the lists until the user's email is verified. */
export function VerifyEmailBar() {
  const colors = useWhatsAppColors();
  const t = useStrings();
  const { unverified, openVerify } = useVerifyEmail();
  if (!unverified) return null;

  return (
    <Pressable
      accessibilityRole="button"
      onPress={openVerify}
      style={({ pressed }) => [
        styles.bar,
        { backgroundColor: colors.chipSelected },
        pressed && styles.pressed,
      ]}
    >
      <Icon name="mail" size={22} color={colors.chipTextSelected} />
      <View style={styles.flex}>
        <Text style={[styles.barTitle, { color: colors.chipTextSelected }]}>
          {t.verifyEmail.title}
        </Text>
        <Text style={[styles.barText, { color: colors.chipTextSelected }]}>
          {t.verifyEmail.barHint}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.45)",
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  card: { width: "100%", maxWidth: 400, borderRadius: 24, padding: 24 },
  circle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: "center",
    justifyContent: "center",
    alignSelf: "center",
    marginBottom: 14,
  },
  title: {
    fontSize: 20,
    fontWeight: "600",
    textAlign: "center",
    marginBottom: 8,
  },
  message: {
    fontSize: 15,
    lineHeight: 21,
    textAlign: "center",
    marginBottom: 18,
  },
  input: {
    height: 50,
    borderRadius: 12,
    paddingHorizontal: 16,
    fontSize: 16,
    marginBottom: 12,
  },
  error: {
    fontSize: 14,
    lineHeight: 19,
    textAlign: "center",
    marginBottom: 12,
  },
  link: { alignItems: "center", paddingVertical: 12 },
  linkText: { fontSize: 15, fontWeight: "600", textAlign: "center" },
  pressed: { opacity: 0.7 },
  bar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    marginHorizontal: 16,
    marginBottom: 10,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 14,
  },
  barTitle: { fontSize: 15, fontWeight: "600" },
  barText: { fontSize: 13, lineHeight: 18, opacity: 0.85 },
});
