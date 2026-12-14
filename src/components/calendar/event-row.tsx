import { Pressable, StyleSheet, Text, View } from "react-native";

import { Icon } from "@/components/ui/icon";
import { useFontScale, useWhatsAppColors } from "@/constants/whatsapp";
import type { CalendarEvent } from "@/data/lists-store";
import type { TodoList } from "@/data/todo-lists";
import type { DateFormatter } from "@/lib/date-format";
import { repeatLabel } from "@/lib/repeat";
import { lowerFirst, useStrings } from "@/lib/i18n";

type EventRowProps = {
  event: CalendarEvent;
  list: TodoList | undefined;
  now: number;
  formatDate: DateFormatter;
  onPress: () => void;
  onLongPress?: () => void;
};

/** One event: time, title, its list, and a bell if it will remind. */
export function EventRow({
  event,
  list,
  now,
  formatDate,
  onPress,
  onLongPress,
}: EventRowProps) {
  const colors = useWhatsAppColors();
  const t = useStrings();
  const fontScale = useFontScale();
  const past = event.at <= now;
  const reminding = event.remind && !event.done && !past;
  // Red for what's still ahead; grey once it has passed or is done.
  const barColor = event.done || past ? colors.divider : "#E5384D";

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[
        event.title,
        formatDate.time(event.at),
        event.done ? t.calendar.done : past ? t.calendar.passed : null,
        event.repeat ? lowerFirst(repeatLabel(event.repeat)) : null,
        list ? t.calendar.inList(list.name) : null,
      ]
        .filter(Boolean)
        .join(", ")}
      accessibilityHint={
        onLongPress ? t.calendar.openEditHint : t.calendar.openHint
      }
      onPress={onPress}
      onLongPress={onLongPress}
      delayLongPress={300}
      style={({ pressed }) => [
        styles.row,
        pressed && { backgroundColor: colors.pressed },
      ]}
    >
      <Text
        style={[
          styles.time,
          { color: colors.subText, fontSize: 14 * fontScale },
        ]}
      >
        {formatDate.time(event.at)}
      </Text>
      <View style={[styles.bar, { backgroundColor: barColor }]} />
      <View style={[styles.text, past && !event.done && styles.passed]}>
        <Text
          numberOfLines={2}
          style={[
            styles.title,
            { fontSize: 16 * fontScale },
            { color: colors.headerText },
            event.done && styles.done,
          ]}
        >
          {event.title}
        </Text>
        {list && (
          <Text
            numberOfLines={1}
            style={[
              styles.list,
              { color: colors.subText, fontSize: 13 * fontScale },
            ]}
          >
            {list.icon} {list.name}
          </Text>
        )}
      </View>
      {event.repeat && <Icon name="repeat" size={18} color={colors.icon} />}
      {reminding && <Icon name="bell" size={18} color={colors.icon} />}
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
  passed: { opacity: 0.6 },
  list: { fontSize: 13, marginTop: 2 },
});
