import { Tabs } from "expo-router";

import { TabBar } from "@/components/ui/tab-bar";
import { useWideLayout } from "@/lib/wide-layout";

/**
 * The two main pages, Create list and Lists, with a bar at the bottom like
 * an AI app's. The wide web layout has the sidebar instead, so no bar.
 */
export default function TabsLayout() {
  const wide = useWideLayout();
  return (
    <Tabs
      screenOptions={{ headerShown: false }}
      tabBar={(props) => (wide ? null : <TabBar {...props} />)}
    >
      <Tabs.Screen name="index" />
      <Tabs.Screen name="lists" />
    </Tabs>
  );
}
