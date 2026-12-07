import { Pressable, StyleSheet, Text, View } from "react-native";

import { useWhatsAppColors } from "@/constants/whatsapp";

type TabsProps<T extends string> = {
  tabs: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
};

/** WhatsApp-style top tabs: green label and underline on the active one. */
export function Tabs<T extends string>({
  tabs,
  value,
  onChange,
}: TabsProps<T>) {
  const colors = useWhatsAppColors();

  return (
    <View
      accessibilityRole="tablist"
      style={[
        styles.tabs,
        { backgroundColor: colors.header, borderBottomColor: colors.divider },
      ]}
    >
      {tabs.map((tab) => {
        const active = tab.value === value;
        return (
          <Pressable
            key={tab.value}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            onPress={() => onChange(tab.value)}
            style={styles.tab}
          >
            <Text
              numberOfLines={1}
              style={[
                styles.tabText,
                { color: active ? colors.accent : colors.subText },
              ]}
            >
              {tab.label}
            </Text>
            <View
              style={[
                styles.tabLine,
                active && { backgroundColor: colors.accent },
              ]}
            />
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  tabs: {
    flexDirection: "row",
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  tab: { flex: 1, alignItems: "center", paddingTop: 12 },
  tabText: { fontSize: 15, fontWeight: "600", marginBottom: 10 },
  tabLine: {
    height: 3,
    alignSelf: "stretch",
    marginHorizontal: 16,
    borderTopLeftRadius: 3,
    borderTopRightRadius: 3,
  },
});
