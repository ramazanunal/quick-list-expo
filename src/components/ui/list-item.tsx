import { Pressable, StyleSheet, Text, View } from "react-native";

import { Icon } from "@/components/ui/icon";
import { useWhatsAppColors } from "@/constants/whatsapp";
import { useDateFormatter } from "@/lib/date-format";
import type { TodoList } from "@/data/todo-lists";

type ListItemProps = TodoList & {
  /** True while the home screen is in selection mode. */
  selecting: boolean;
  selected: boolean;
  onPress: () => void;
  onLongPress: () => void;
};

export function ListItem({
  selecting,
  selected,
  onPress,
  onLongPress,
  ...list
}: ListItemProps) {
  const colors = useWhatsAppColors();
  const formatDate = useDateFormatter();
  const remaining = list.totalTasks - list.completedTasks;
  const allDone = remaining === 0;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${list.name}, ${remaining} items left`}
      accessibilityState={selecting ? { selected } : undefined}
      accessibilityHint={
        selecting
          ? "Selects or deselects this list"
          : "Opens the list. Long press to select lists."
      }
      onPress={onPress}
      onLongPress={onLongPress}
      delayLongPress={300}
    >
      {({ pressed }) => (
        <View
          style={[
            styles.row,
            pressed && { backgroundColor: colors.pressed },
            selected && { backgroundColor: colors.selectedRow },
          ]}
        >
          <View>
            <View
              style={[styles.avatar, { backgroundColor: list.iconBackground }]}
            >
              <Text style={styles.icon}>{list.icon}</Text>
            </View>
            {selected && (
              <View
                style={[
                  styles.selectedBadge,
                  {
                    backgroundColor: colors.accent,
                    borderColor: colors.background,
                  },
                ]}
              >
                <Icon name="check" size={14} color={colors.badgeText} />
              </View>
            )}
          </View>

          <View style={[styles.content, { borderBottomColor: colors.divider }]}>
            <View style={styles.line}>
              <Text
                numberOfLines={1}
                style={[styles.name, { color: colors.headerText }]}
              >
                {list.name}
              </Text>
              <Text
                style={[
                  styles.time,
                  { color: allDone ? colors.subText : colors.accent },
                ]}
              >
                {formatDate.listTimestamp(list.updatedAt)}
              </Text>
            </View>

            <View style={styles.line}>
              <Icon
                name="check"
                size={16}
                color={allDone ? colors.tickDone : colors.tick}
                style={styles.tick}
              />
              <Text
                numberOfLines={1}
                style={[styles.preview, { color: colors.subText }]}
              >
                {list.preview}
              </Text>
              {!allDone && (
                <View
                  style={[styles.badge, { backgroundColor: colors.accent }]}
                >
                  <Text style={[styles.badgeText, { color: colors.badgeText }]}>
                    {remaining}
                  </Text>
                </View>
              )}
            </View>
          </View>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    padding: 12,
  },
  avatar: {
    width: 52,
    height: 52,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 26,
    marginRight: 14,
  },
  icon: {
    fontSize: 24,
  },
  selectedBadge: {
    position: "absolute",
    right: 10,
    bottom: -2,
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
  },
  content: {
    flex: 1,
    minWidth: 0,
    paddingVertical: 13,
    paddingRight: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  line: {
    flexDirection: "row",
    alignItems: "center",
  },
  name: {
    flex: 1,
    fontSize: 17,
    lineHeight: 22,
    fontWeight: "600",
  },
  time: {
    marginLeft: 8,
    fontSize: 12,
  },
  tick: {
    marginRight: 4,
  },
  preview: {
    flex: 1,
    marginTop: 2,
    fontSize: 15,
    lineHeight: 20,
  },
  badge: {
    minWidth: 21,
    height: 21,
    marginLeft: 8,
    paddingHorizontal: 6,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
  },
  badgeText: {
    fontSize: 12,
    fontWeight: "700",
  },
});
