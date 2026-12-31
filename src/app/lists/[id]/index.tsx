import { useLocalSearchParams } from "expo-router";

import { ListChat } from "@/components/chat/list-chat";

/** One list, opened from the Lists page or the web sidebar. */
export default function ListPage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <ListChat listId={id} />;
}
