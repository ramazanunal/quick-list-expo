import { Pressable, StyleSheet, Text, View } from "react-native";

import { Icon } from "@/components/ui/icon";
import { useWhatsAppColors } from "@/constants/whatsapp";
import type { CalendarEvent } from "@/data/lists-store";
import type { TodoList } from "@/data/todo-lists";
import type { DateFormatter } from "@/lib/date-format";

type EventRowProps = {
  event: CalendarEvent;
  list: TodoList | undefined;
  now: number;
  formatDate: DateFormatter;
  onPress: () => void;
};

/** One event: time, title, its list, and a bell if it will remind. */
export function EventRow({
  event,
  list,
  now,
  formatDate,
  onPress,
}: EventRowProps) {
  const colors = useWhatsAppColors();
  const reminding = event.remind && !event.done && event.at > now;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${event.title}, ${formatDate.time(event.at)}${
        event.done ? ", done" : ""
      }${list ? `, in ${list.name}` : ""}`}
      accessibilityHint="Opens the list"
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        pressed && { backgroundColor: colors.pressed },
      ]}
    >
      <Text style={[styles.time, { color: colors.subText }]}>
        {formatDate.time(event.at)}
      </Text>
      <View
        style={[
          styles.bar,
          { backgroundColor: event.done ? colors.divider : "#E5384D" },
        ]}
      />
      <View style={styles.text}>
        <Text
          numberOfLines={2}
          style={[
            styles.title,
            { color: colors.headerText },
            event.done && styles.done,
          ]}
        >
          {event.title}
        </Text>
        {list && (
          <Text
            numberOfLines={1}
            style={[styles.list, { color: colors.subText }]}
          >
            {list.icon} {list.name}
          </Text>
        )}
      </View>
      {reminding && <Icon name="bell" size={18} color={colors.subText} />}
      {event.done && <Icon name="check" size={18} color={colors.tickDone} />}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  time: { width: 64, fontSize: 14, fontVariant: ["tabular-nums"] },
  bar: { width: 4, alignSelf: "stretch", borderRadius: 2 },
  text: { flex: 1, minWidth: 0 },
  title: { fontSize: 16 },
  done: { textDecorationLine: "line-through", opacity: 0.6 },
  list: { fontSize: 13, marginTop: 2 },
});
