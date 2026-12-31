import { Redirect, type Href } from "expo-router";

import { ListHub } from "@/components/list-hub/list-hub";
import { useWideLayout } from "@/lib/wide-layout";

// (tabs)/index.tsx is served at "/", but this Expo Router version types it
// only as "/(tabs)/index"; same for router.navigate in list-hub.tsx.

/** Lists: every list, by group. On the wide web it's the sidebar instead. */
export default function ListsPage() {
  const wide = useWideLayout();
  if (wide) return <Redirect href={"/" as Href} />;
  return <ListHub />;
}
