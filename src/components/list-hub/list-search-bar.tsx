import { Pressable, StyleSheet, TextInput, View } from "react-native";

import { Icon } from "@/components/ui/icon";
import { useWhatsAppColors } from "@/constants/whatsapp";

type ListSearchBarProps = {
  value: string;
  onChangeText: (value: string) => void;
};

export function ListSearchBar({ value, onChangeText }: ListSearchBarProps) {
  const colors = useWhatsAppColors();

  return (
    <View style={[styles.container, { backgroundColor: colors.search }]}>
      <Icon name="search" size={20} color={colors.subText} />
      <TextInput
        accessibilityLabel="Search lists"
        placeholder="Search"
        placeholderTextColor={colors.subText}
        returnKeyType="search"
        value={value}
        onChangeText={onChangeText}
        style={[styles.input, { color: colors.headerText }]}
      />
      {value.length > 0 && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Clear search"
          hitSlop={8}
          onPress={() => onChangeText("")}
          style={styles.clearButton}
        >
          <Icon name="close" size={18} color={colors.subText} />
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
