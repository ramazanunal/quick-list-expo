import { Pressable, StyleSheet, TextInput, View } from "react-native";

import { Icon } from "@/components/ui/icon";
import { useWhatsAppColors } from "@/constants/whatsapp";
import { useStrings } from "@/lib/i18n";

type ListSearchBarProps = {
  value: string;
  onChangeText: (value: string) => void;
};

export function ListSearchBar({ value, onChangeText }: ListSearchBarProps) {
  const colors = useWhatsAppColors();
  const t = useStrings();

  return (
    <View style={[styles.container, { backgroundColor: colors.search }]}>
      <Icon name="search" size={20} color={colors.icon} />
      <TextInput
        accessibilityLabel={t.home.searchLists}
        placeholder={t.home.search}
        placeholderTextColor={colors.subText}
        returnKeyType="search"
        value={value}
        onChangeText={onChangeText}
        style={[styles.input, { color: colors.headerText }]}
      />
      {value.length > 0 && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t.home.clearSearch}
          hitSlop={8}
          onPress={() => onChangeText("")}
          style={styles.clearButton}
        >
          <Icon name="close" size={18} color={colors.icon} />
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    height: 44,
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 22,
    paddingHorizontal: 14,
  },
  input: {
    flex: 1,
    height: 44,
    paddingHorizontal: 10,
    fontSize: 16,
  },
  clearButton: {
    width: 28,
    alignItems: "center",
    justifyContent: "center",
  },
});
