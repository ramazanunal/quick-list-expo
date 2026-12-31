import type { BottomTabBarProps } from "expo-router/tabs";
import { Pressable, StyleSheet, View } from "react-native";

import { Icon, type IconName } from "@/components/ui/icon";
import { useWhatsAppColors } from "@/constants/whatsapp";
import { useStrings } from "@/lib/i18n";

/**
 * The bottom bar for Create list and Lists, like Claude's: an icon for each
 * page (named for screen readers), the open one in a soft pill.
 */
export function TabBar({ state, navigateToTab, insets }: BottomTabBarProps) {
  const t = useStrings();
  const colors = useWhatsAppColors();

  const tabs: Record<string, { label: string; icon: IconName }> = {
    index: { label: t.tabs.create, icon: "newList" },
    lists: { label: t.tabs.lists, icon: "lists" },
  };

  return (
    <View
      accessibilityRole="tablist"
      style={[
        styles.bar,
        {
          backgroundColor: colors.background,
          paddingBottom: Math.max(insets.bottom, 8),
        },
      ]}
    >
      {state.routes.map((route, index) => {
        const tab = tabs[route.name];
        if (!tab) return null;
        const focused = state.index === index;
        return (
          <Pressable
            key={route.key}
            accessibilityRole="tab"
            accessibilityLabel={tab.label}
            accessibilityState={{ selected: focused }}
            hitSlop={8}
            onPress={() => {
              if (!focused) navigateToTab(route.key);
            }}
            style={({ pressed }) => [
              styles.tab,
              focused && { backgroundColor: colors.search },
              pressed && styles.pressed,
            ]}
          >
            <Icon
              name={tab.icon}
              size={24}
              color={focused ? colors.headerText : colors.subText}
            />
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  // Like Claude's: just icons on the page's own background, no divider;
  // the open page's icon sits in a soft rounded pill.
  bar: {
    flexDirection: "row",
    justifyContent: "center",
    gap: 56,
    paddingTop: 8,
  },
  tab: {
    width: 64,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
  },
  pressed: { opacity: 0.6 },
});
