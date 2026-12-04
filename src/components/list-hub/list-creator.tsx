import { useState } from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";

import { useWhatsAppColors } from "@/constants/whatsapp";
import { ALL_GROUP, useLists } from "@/data/lists-store";

const ICONS = [
  { icon: "📝", background: "#E4F0FC" },
  { icon: "🛒", background: "#E5F4E9" },
  { icon: "🏡", background: "#F9E8E3" },
  { icon: "💼", background: "#E8EDFF" },
  { icon: "🎁", background: "#FCE4EC" },
  { icon: "✈️", background: "#E4F0FC" },
  { icon: "📚", background: "#EFE8F7" },
  { icon: "🏋️", background: "#FFF2D8" },
  { icon: "🍳", background: "#EAF3DF" },
  { icon: "🎉", background: "#FFF2D8" },
  { icon: "💡", background: "#FFF8D6" },
  { icon: "❤️", background: "#FCE4EC" },
];

type ListCreatorProps = {
  visible: boolean;
  /** Group to preselect, e.g. the filter currently shown. */
  initialGroup: string;
  onClose: () => void;
  onCreated: (id: string) => void;
};

export function ListCreator(props: ListCreatorProps) {
  return (
    <Modal
      visible={props.visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={props.onClose}
    >
      {props.visible && <ListForm {...props} />}
    </Modal>
  );
}

function ListForm({ initialGroup, onClose, onCreated }: ListCreatorProps) {
  const colors = useWhatsAppColors();
  const { groups, createList } = useLists();

  const [name, setName] = useState("");
  const [iconIndex, setIconIndex] = useState(0);
  const [group, setGroup] = useState(
    initialGroup === ALL_GROUP ? "" : initialGroup,
  );

  const canCreate = name.trim().length > 0;
  const { icon, background } = ICONS[iconIndex];

  const create = () => {
    if (!canCreate) return;
    const id = createList({ name, icon, iconBackground: background, group });
    onCreated(id);
  };

  const groupOptions = [{ label: "None", value: "" }].concat(
    groups.map((g) => ({ label: g, value: g })),
  );

  return (
    <SafeAreaProvider>
      <SafeAreaView
        style={[styles.container, { backgroundColor: colors.background }]}
      >
        <View style={[styles.header, { borderBottomColor: colors.divider }]}>
          <Pressable accessibilityRole="button" hitSlop={10} onPress={onClose}>
            <Text style={[styles.headerButton, { color: colors.accent }]}>
              Cancel
            </Text>
          </Pressable>
          <Text style={[styles.headerTitle, { color: colors.headerText }]}>
            New list
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ disabled: !canCreate }}
            disabled={!canCreate}
            hitSlop={10}
            onPress={create}
          >
            <Text
              style={[
                styles.headerButton,
                styles.bold,
                { color: colors.accent },
                !canCreate && styles.disabled,
              ]}
            >
              Create
            </Text>
          </Pressable>
        </View>

        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.body}
        >
          <View style={styles.nameRow}>
            <View style={[styles.preview, { backgroundColor: background }]}>
              <Text style={styles.previewIcon}>{icon}</Text>
            </View>
            <TextInput
              accessibilityLabel="List name"
              autoFocus
              placeholder="List name"
              placeholderTextColor={colors.subText}
              value={name}
              maxLength={40}
              onChangeText={setName}
              onSubmitEditing={create}
              returnKeyType="done"
              style={[
                styles.nameInput,
                {
                  color: colors.headerText,
                  borderBottomColor: colors.accent,
                },
              ]}
            />
          </View>

          <Text style={[styles.label, { color: colors.subText }]}>Icon</Text>
          <View style={styles.iconGrid}>
            {ICONS.map((option, index) => {
              const selected = index === iconIndex;
              return (
                <Pressable
                  key={option.icon}
                  accessibilityRole="radio"
                  accessibilityLabel={option.icon}
                  accessibilityState={{ selected }}
                  onPress={() => setIconIndex(index)}
                  style={[
                    styles.iconOption,
                    { backgroundColor: option.background },
                    selected && { borderColor: colors.accent },
                  ]}
                >
                  <Text style={styles.iconOptionText}>{option.icon}</Text>
                </Pressable>
              );
            })}
          </View>

          <Text style={[styles.label, { color: colors.subText }]}>Group</Text>
          <View style={styles.chips}>
            {groupOptions.map((option) => {
              const selected = option.value === group;
              return (
                <Pressable
                  key={option.label}
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                  onPress={() => setGroup(option.value)}
                  style={[
                    styles.chip,
                    {
                      backgroundColor: selected
                        ? colors.chipSelected
                        : colors.chip,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.chipText,
                      {
                        color: selected
                          ? colors.chipTextSelected
                          : colors.chipText,
                      },
                    ]}
                  >
                    {option.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </ScrollView>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    height: 56,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerTitle: { fontSize: 17, fontWeight: "600" },
  headerButton: { fontSize: 16 },
  bold: { fontWeight: "600" },
  disabled: { opacity: 0.4 },
  body: { padding: 16 },
  nameRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 28,
  },
  preview: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 14,
  },
  previewIcon: { fontSize: 26 },
  nameInput: {
    flex: 1,
    minWidth: 0,
    height: 44,
    fontSize: 18,
    borderBottomWidth: 2,
  },
  label: {
    fontSize: 13,
    fontWeight: "600",
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginBottom: 10,
  },
  iconGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    marginBottom: 28,
  },
  iconOption: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: "transparent",
  },
  iconOptionText: { fontSize: 22 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    height: 32,
    justifyContent: "center",
    borderRadius: 16,
    paddingHorizontal: 14,
  },
  chipText: { fontSize: 14, fontWeight: "500" },
});
