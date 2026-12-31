import { Pressable, StyleSheet, Text, View } from "react-native";

import { Icon } from "@/components/ui/icon";
import {
  useFontScale,
  useIconBackground,
  useWhatsAppColors,
} from "@/constants/whatsapp";
import { useDateFormatter } from "@/lib/date-format";
import type { TodoList } from "@/data/todo-lists";
import { useStrings } from "@/lib/i18n";
import { shortenLinks } from "@/lib/links";

type ListItemProps = TodoList & {
  /** True while the home screen is in selection mode. */
  selecting: boolean;
  selected: boolean;
  /** The list open beside the sidebar (wide web layout). */
  active?: boolean;
  onPress: () => void;
  onLongPress: () => void;
};

export function ListItem({
  selecting,
  selected,
  active,
  onPress,
  onLongPress,
  ...list
}: ListItemProps) {
  const colors = useWhatsAppColors();
  const iconBackground = useIconBackground();
  const t = useStrings();
  const fontScale = useFontScale();
  const formatDate = useDateFormatter();
  const remaining = list.totalTasks - list.completedTasks;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t.home.listLabel(list.name, remaining)}
      accessibilityState={selecting ? { selected } : undefined}
      accessibilityHint={selecting ? t.home.selectHint : t.home.openHint}
      onPress={onPress}
      onLongPress={onLongPress}
      delayLongPress={300}
    >
      {({ pressed }) => (
        <View
          style={[
            styles.row,
            (pressed || active) && { backgroundColor: colors.pressed },
            selected && { backgroundColor: colors.selectedRow },
          ]}
        >
          <View>
            <View
              style={[
                styles.avatar,
                { backgroundColor: iconBackground(list.iconBackground) },
              ]}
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
                style={[
                  styles.name,
                  {
                    color: colors.headerText,
                    fontSize: 17 * fontScale,
                    lineHeight: 22 * fontScale,
                  },
                ]}
              >
                {list.name}
              </Text>
              <Text style={[styles.time, { color: colors.subText }]}>
                {formatDate.listTimestamp(list.updatedAt)}
              </Text>
            </View>

            <View style={styles.line}>
              <Text
                numberOfLines={1}
                style={[
                  styles.preview,
                  {
                    color: colors.subText,
                    fontSize: 15 * fontScale,
                    lineHeight: 20 * fontScale,
                  },
                ]}
              >
                {shortenLinks(list.preview) || t.list.noItems}
              </Text>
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
  preview: {
    flex: 1,
    marginTop: 2,
    fontSize: 15,
    lineHeight: 20,
  },
});
