import { Pressable, ScrollView, StyleSheet, Text } from "react-native";

import { Icon } from "@/components/ui/icon";
import { useWhatsAppColors } from "@/constants/whatsapp";
import { ALL_GROUP } from "@/data/lists-store";
import { groupLabel } from "@/lib/group-name";
import { useStrings } from "@/lib/i18n";

type ListCategoryTabsProps = {
  groups: string[];
  selectedGroup: string;
  onSelect: (group: string) => void;
  onLongPressGroup: (group: string) => void;
  onAddGroup: () => void;
};

export function ListCategoryTabs({
  groups,
  selectedGroup,
  onSelect,
  onLongPressGroup,
  onAddGroup,
}: ListCategoryTabsProps) {
  const colors = useWhatsAppColors();
  const t = useStrings();

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={styles.content}
      style={styles.scrollView}
    >
      {[ALL_GROUP, ...groups].map((group) => {
        const selected = group === selectedGroup;
        const editable = group !== ALL_GROUP;

        return (
          <Pressable
            key={group}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            accessibilityHint={editable ? t.home.groupHint : undefined}
            onPress={() => onSelect(group)}
            onLongPress={editable ? () => onLongPressGroup(group) : undefined}
            style={({ pressed }) => [
              styles.chip,
              {
                backgroundColor: selected ? colors.chipSelected : colors.chip,
              },
              pressed && styles.pressed,
            ]}
          >
            <Text
              style={[
                styles.label,
                { color: selected ? colors.chipTextSelected : colors.chipText },
              ]}
            >
              {editable ? groupLabel(group, t) : t.home.all}
            </Text>
          </Pressable>
        );
      })}

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t.home.newGroup}
        onPress={onAddGroup}
        style={({ pressed }) => [
          styles.chip,
          styles.addChip,
          { borderColor: colors.divider },
          pressed && styles.pressed,
        ]}
      >
        <Icon name="add" size={18} color={colors.chipText} />
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scrollView: {
    marginHorizontal: -16,
    marginTop: 12,
    marginBottom: 6,
  },
  content: {
    paddingHorizontal: 16,
    gap: 8,
  },
  chip: {
    height: 32,
    justifyContent: "center",
    borderRadius: 16,
    paddingHorizontal: 14,
  },
  addChip: {
    borderWidth: 1,
    paddingHorizontal: 12,
  },
  label: {
    fontSize: 14,
    fontWeight: "500",
  },
  pressed: {
    opacity: 0.7,
  },
});
