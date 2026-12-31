import { useLocalSearchParams } from "expo-router";

import { ListChat } from "@/components/chat/list-chat";

/**
 * Create list, the first page: an empty list to type into, like an AI app's
 * new chat. The first item sent creates the list. `fresh` changes when the
 * web sidebar's "New list" asks to start over.
 */
export default function CreateListPage() {
  const { fresh } = useLocalSearchParams<{ fresh?: string }>();
  return <ListChat creating freshKey={fresh} />;
}
