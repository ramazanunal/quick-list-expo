import { useState } from "react";
import {
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";

import { Icon } from "@/components/ui/icon";
import { SheetModal } from "@/components/ui/sheet-modal";
import { useIconBackground, useWhatsAppColors } from "@/constants/whatsapp";
import { useLists } from "@/data/lists-store";
import { groupLabel } from "@/lib/group-name";
import { useStrings } from "@/lib/i18n";

type GroupEditorProps = {
  visible: boolean;
  /** The group being edited; omit to create a new group. */
  group?: string;
  onClose: () => void;
  onSaved: (name: string) => void;
  onDelete: (name: string) => void;
};

export function GroupEditor(props: GroupEditorProps) {
  return (
    <SheetModal visible={props.visible} onClose={props.onClose}>
      {/* Remount the form each time it opens so it starts from fresh values. */}
      {props.visible && <GroupForm {...props} />}
    </SheetModal>
  );
}

function GroupForm({ group, onClose, onSaved, onDelete }: GroupEditorProps) {
  const colors = useWhatsAppColors();
  const iconBackground = useIconBackground();
  const t = useStrings();
  const { lists, validateGroupName, saveGroup } = useLists();

  const [name, setName] = useState(group ? groupLabel(group, t) : "");
  const [selected, setSelected] = useState<Set<string>>(
    () =>
      new Set(
        group ? lists.filter((l) => l.category === group).map((l) => l.id) : [],
      ),
  );
  const [touched, setTouched] = useState(false);

  const error = validateGroupName(name, group);

  const toggle = (id: string) =>
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const save = () => {
    setTouched(true);
    if (error) return;
    onSaved(saveGroup(name, [...selected], group));
  };

  return (
    <SafeAreaProvider>
      <SafeAreaView
        style={[styles.container, { backgroundColor: colors.background }]}
      >
        <View style={[styles.header, { borderBottomColor: colors.divider }]}>
          <Pressable accessibilityRole="button" hitSlop={10} onPress={onClose}>
            <Text style={[styles.headerButton, { color: colors.accent }]}>
              {t.common.cancel}
            </Text>
          </Pressable>
          <Text style={[styles.headerTitle, { color: colors.headerText }]}>
            {group ? t.home.editGroup : t.home.newGroup}
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ disabled: !!error }}
            hitSlop={10}
            onPress={save}
          >
            <Text
              style={[
                styles.headerButton,
                styles.saveText,
                { color: colors.accent },
                error && styles.disabled,
              ]}
            >
              {t.common.save}
            </Text>
          </Pressable>
        </View>

        <FlatList
          data={lists}
          keyExtractor={(item) => item.id}
          keyboardShouldPersistTaps="handled"
          ListHeaderComponent={
            <View style={styles.form}>
              <Text style={[styles.label, { color: colors.subText }]}>
                {t.home.groupName}
              </Text>
              <TextInput
                accessibilityLabel={t.home.groupName}
                autoFocus={!group}
                placeholder={t.home.groupExample}
                placeholderTextColor={colors.subText}
                value={name}
                maxLength={30}
                onChangeText={setName}
                onBlur={() => setTouched(true)}
                returnKeyType="done"
                style={[
                  styles.input,
                  { backgroundColor: colors.search, color: colors.headerText },
                ]}
              />
              {touched && error && <Text style={styles.error}>{error}</Text>}
              <Text
                style={[
                  styles.label,
                  styles.section,
                  { color: colors.subText },
                ]}
              >
                {t.home.listsInGroup} · {selected.size}
              </Text>
            </View>
          }
          renderItem={({ item }) => {
            const checked = selected.has(item.id);
            const otherGroup =
              item.category && item.category !== group
                ? groupLabel(item.category, t)
                : null;

            return (
              <Pressable
                accessibilityRole="checkbox"
                accessibilityState={{ checked }}
                onPress={() => toggle(item.id)}
              >
                {({ pressed }) => (
                  <View
                    style={[
                      styles.row,
                      pressed && { backgroundColor: colors.pressed },
                    ]}
                  >
                    <View
                      style={[
                        styles.avatar,
                        {
                          backgroundColor: iconBackground(item.iconBackground),
                        },
                      ]}
                    >
                      <Text style={styles.avatarIcon}>{item.icon}</Text>
                    </View>
                    <View style={styles.rowText}>
                      <Text
                        numberOfLines={1}
                        style={[styles.rowTitle, { color: colors.headerText }]}
                      >
                        {item.name}
                      </Text>
                      {otherGroup && (
                        <Text
                          numberOfLines={1}
                          style={[
                            styles.rowSubtitle,
                            { color: colors.subText },
                          ]}
                        >
                          {checked
                            ? t.home.movesFrom(otherGroup)
                            : t.home.inGroup(otherGroup)}
                        </Text>
                      )}
                    </View>
                    <View
                      style={[
                        styles.check,
                        checked
                          ? {
                              backgroundColor: colors.accent,
                              borderColor: colors.accent,
                            }
                          : { borderColor: colors.subText },
                      ]}
                    >
                      {checked && (
                        <Icon name="check" size={15} color="#FFFFFF" />
                      )}
                    </View>
                  </View>
                )}
              </Pressable>
            );
          }}
          ListFooterComponent={
            group ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => onDelete(group)}
                style={styles.deleteButton}
              >
                <Text style={styles.deleteText}>{t.home.deleteGroup}</Text>
              </Pressable>
            ) : undefined
          }
        />
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const DANGER = "#EA0038";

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
  saveText: { fontWeight: "600" },
  disabled: { opacity: 0.4 },
  form: { paddingHorizontal: 16, paddingTop: 20 },
  label: {
    fontSize: 13,
    fontWeight: "600",
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginBottom: 8,
  },
  section: { marginTop: 24 },
  input: {
    height: 46,
    borderRadius: 12,
    paddingHorizontal: 14,
    fontSize: 16,
  },
  error: { color: DANGER, fontSize: 13, marginTop: 6 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  avatarIcon: { fontSize: 20 },
  rowText: { flex: 1, minWidth: 0 },
  rowTitle: { fontSize: 16, fontWeight: "500" },
  rowSubtitle: { fontSize: 13, marginTop: 2 },
  check: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
    marginLeft: 12,
  },
  deleteButton: {
    alignItems: "center",
    paddingVertical: 18,
    marginTop: 16,
  },
  deleteText: { color: DANGER, fontSize: 16, fontWeight: "600" },
});
