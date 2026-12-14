import { useState, type Ref } from "react";
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputInstance,
  type TextInputProps,
} from "react-native";

import { Icon } from "@/components/ui/icon";
import { useWhatsAppColors } from "@/constants/whatsapp";
import { PASSWORD_RULES } from "@/lib/email-auth";
import { useStrings } from "@/lib/i18n";

type PasswordInputProps = Omit<
  TextInputProps,
  "secureTextEntry" | "style" | "placeholderTextColor"
> & {
  ref?: Ref<TextInputInstance>;
  /** True for a new password: tells autofill to suggest a strong one. */
  isNew?: boolean;
};

/** Password field with an eye button that shows or hides what was typed. */
export function PasswordInput({
  ref,
  isNew,
  placeholder: placeholderProp,
  ...props
}: PasswordInputProps) {
  const colors = useWhatsAppColors();
  const t = useStrings();
  const placeholder = placeholderProp ?? t.password.password;
  const [visible, setVisible] = useState(false);

  return (
    <View style={[styles.field, { backgroundColor: colors.search }]}>
      <TextInput
        ref={ref}
        accessibilityLabel={placeholder}
        placeholder={placeholder}
        placeholderTextColor={colors.subText}
        secureTextEntry={!visible}
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete={isNew ? "new-password" : "current-password"}
        textContentType={isNew ? "newPassword" : "password"}
        {...props}
        style={[styles.input, { color: colors.headerText }]}
      />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={visible ? t.password.hide : t.password.show}
        hitSlop={8}
        onPress={() => setVisible((current) => !current)}
        style={styles.eyeButton}
      >
        <Icon
          name={visible ? "eyeSlash" : "eye"}
          size={22}
          color={colors.icon}
        />
      </Pressable>
    </View>
  );
}

/** Live checklist of PASSWORD_RULES for a new password. */
export function PasswordRules({ password }: { password: string }) {
  const colors = useWhatsAppColors();
  const t = useStrings();

  return (
    <View style={styles.rules} accessibilityLabel={t.password.mustHave}>
      {PASSWORD_RULES.map((rule) => {
        const met = rule.test(password);
        const label = rule.label(t);
        return (
          <View
            key={label}
            accessible
            accessibilityLabel={`${label}: ${met ? t.password.met : t.password.missing}`}
            style={styles.rule}
          >
            {met ? (
              <Icon name="check" size={16} color={colors.accent} />
            ) : (
              <View style={[styles.ruleDot, { borderColor: colors.subText }]} />
            )}
            <Text
              style={[
                styles.ruleText,
                { color: met ? colors.headerText : colors.subText },
              ]}
            >
              {label}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

/** Shared look for the plain text inputs next to a PasswordInput. */
export const fieldStyles = StyleSheet.create({
  input: {
    height: 50,
    borderRadius: 12,
    paddingHorizontal: 16,
    fontSize: 16,
    marginBottom: 12,
  },
});

const styles = StyleSheet.create({
  field: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 12,
    marginBottom: 12,
  },
  input: {
    flex: 1,
    height: 50,
    paddingHorizontal: 16,
    fontSize: 16,
  },
  eyeButton: {
    width: 48,
    height: 50,
    alignItems: "center",
    justifyContent: "center",
  },
  rules: {
    gap: 6,
    marginTop: 2,
    marginBottom: 16,
    paddingHorizontal: 4,
  },
  rule: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  ruleDot: {
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 1.5,
    transform: [{ scale: 0.7 }],
  },
  ruleText: { fontSize: 13 },
});
