import * as Notifications from "expo-notifications";
import { router, type Href } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  BackHandler,
  FlatList,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { VerifyEmailBar } from "@/components/auth/verify-email";
import { GroupEditor } from "@/components/list-hub/group-editor";
import { ListCategoryTabs } from "@/components/list-hub/list-category-tabs";
import { ListCreator } from "@/components/list-hub/list-creator";
import { ListSearchBar } from "@/components/list-hub/list-search-bar";
import { ActionMenu, ConfirmDialog } from "@/components/ui/dialogs";
import { Icon } from "@/components/ui/icon";
import { ListItem } from "@/components/ui/list-item";
import { useWhatsAppColors } from "@/constants/whatsapp";
import { ALL_GROUP, useLists } from "@/data/lists-store";
import type { TodoList } from "@/data/todo-lists";
import { reminderData } from "@/lib/reminders";
import { groupLabel } from "@/lib/group-name";
import { useStrings } from "@/lib/i18n";
import { useWideLayout } from "@/lib/wide-layout";

/** The web has no notifications to tap; Expo's hook throws there. */
const useLastNotificationResponse =
  Platform.OS === "web"
    ? () => null
    : Notifications.useLastNotificationResponse;

type EditorState = { visible: boolean; group?: string };
type ConfirmTarget =
  { kind: "group"; group: string } | { kind: "lists"; ids: string[] };
// Content stays set while a dialog fades out; only `open` changes on close.
type DialogState<T> = { open: boolean; value: T };

/**
 * The lists home: search, group tabs and every list. The home screen on
 * phones, and the left sidebar of the wide web layout, where `activeListId`
 * marks the list open on the right.
 */
export function ListHub({
  activeListId,
  creatingActive = false,
}: {
  activeListId?: string;
  /** The Create list page is open on the right (wide web). */
  creatingActive?: boolean;
}) {
  const colors = useWhatsAppColors();
  const wide = useWideLayout();
  const t = useStrings();
  const { ready, lists, groups, deleteGroup, deleteLists } = useLists();
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState(ALL_GROUP);
  const [editor, setEditor] = useState<EditorState>({ visible: false });
  // The list being edited; kept while the form closes.
  const [editing, setEditing] = useState<DialogState<TodoList | undefined>>({
    open: false,
    value: undefined,
  });
  const [selected, setSelected] = useState<Set<string>>(() => new Set());
  // Long-pressed group whose menu is open, and what is waiting to be confirmed.
  const [groupMenu, setGroupMenu] = useState<DialogState<string>>({
    open: false,
    value: "",
  });
  const [confirm, setConfirm] = useState<DialogState<ConfirmTarget>>({
    open: false,
    value: { kind: "lists", ids: [] },
  });
  const askToConfirm = (value: ConfirmTarget) =>
    setConfirm({ open: true, value });

  // Tapping an event reminder opens its list, also when it launched the app.
  const notificationResponse = useLastNotificationResponse();
  useEffect(() => {
    if (
      notificationResponse?.actionIdentifier !==
      Notifications.DEFAULT_ACTION_IDENTIFIER
    ) {
      return;
    }
    const data = notificationResponse.notification.request.content.data;
    // Reminders set to "Full page" open the full-page alert instead.
    if (reminderData(data)?.fullScreen) return;
    const listId = data?.listId as string | undefined;
    if (!listId) return;
    Notifications.clearLastNotificationResponseAsync().catch(() => {});
    router.push({ pathname: "/lists/[id]", params: { id: listId } });
  }, [notificationResponse]);

  const selecting = selected.size > 0;
  const clearSelection = () => setSelected(new Set());

  // Android back button leaves selection mode first, like WhatsApp.
  useEffect(() => {
    if (!selecting) return;
    const subscription = BackHandler.addEventListener(
      "hardwareBackPress",
      () => {
        setSelected(new Set());
        return true;
      },
    );
    return () => subscription.remove();
  }, [selecting]);

  const toggleSelected = (listId: string) =>
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(listId)) next.delete(listId);
      else next.add(listId);
      return next;
    });

  const openList = (listId: string) => {
    if (selecting) toggleSelected(listId);
    else router.push({ pathname: "/lists/[id]", params: { id: listId } });
  };

  const closeEditor = () =>
    setEditor((current) => ({ ...current, visible: false }));

  const deleteGroupNow = (group: string) => {
    deleteGroup(group);
    closeEditor();
    if (selectedCategory === group) setSelectedCategory(ALL_GROUP);
  };

  const filteredLists = useMemo(() => {
    const query = search.trim().toLowerCase();

    return lists.filter((list) => {
      const matchesCategory =
        selectedCategory === ALL_GROUP || list.category === selectedCategory;
      const matchesSearch =
        query.length === 0 ||
        `${list.name} ${list.preview}`.toLowerCase().includes(query);

      return matchesCategory && matchesSearch;
    });
  }, [lists, search, selectedCategory]);

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <SafeAreaView style={styles.container} edges={["top"]}>
        {selecting ? (
          <View style={styles.topBar}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t.home.cancelSelection}
              hitSlop={12}
              onPress={clearSelection}
              style={styles.iconButton}
            >
              <Icon name="close" color={colors.headerIcon} />
            </Pressable>
            <Text style={[styles.selectionCount, { color: colors.headerText }]}>
              {selected.size}
            </Text>
            {selected.size === 1 && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t.home.editList}
                hitSlop={12}
                onPress={() => {
                  const list = lists.find((l) => selected.has(l.id));
                  if (!list) return;
                  setEditing({ open: true, value: list });
                  clearSelection();
                }}
                style={styles.iconButton}
              >
                <Icon name="edit" color={colors.headerIcon} />
              </Pressable>
            )}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t.home.deleteSelected(selected.size)}
              hitSlop={12}
              onPress={() =>
                askToConfirm({ kind: "lists", ids: [...selected] })
              }
              style={styles.iconButton}
            >
              <Icon name="delete" color={colors.headerIcon} />
            </Pressable>
          </View>
        ) : (
          <View style={styles.topBar}>
            <Text style={[styles.title, { color: colors.accent }]}>
              {t.common.appName}
            </Text>
            <View style={styles.topActions}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t.home.calendar}
                hitSlop={12}
                onPress={() => router.push("/calendar")}
                style={styles.iconButton}
              >
                <Icon name="calendar" color={colors.headerIcon} />
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t.settings.title}
                hitSlop={12}
                // settings/index.tsx is served at /settings, but this Expo Router
                // version types it only as "/settings/index".
                onPress={() => router.push("/settings" as Href)}
                style={styles.iconButton}
              >
                <Icon name="settings" color={colors.headerIcon} />
              </Pressable>
            </View>
          </View>
        )}

        {!selecting && <VerifyEmailBar />}

        {/* Wide web sidebar: start a list, like Claude's "New chat". */}
        {wide && !selecting && (
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ selected: creatingActive }}
            onPress={() =>
              // A new `fresh` value starts over even when already there.
              router.navigate(`/?fresh=${Date.now()}` as Href)
            }
            style={({ pressed, hovered }) => [
              styles.newList,
              {
                backgroundColor: creatingActive
                  ? colors.chipSelected
                  : pressed || hovered
                    ? colors.pressed
                    : "transparent",
              },
            ]}
          >
            <Icon
              name="newList"
              size={22}
              color={creatingActive ? colors.chipTextSelected : colors.icon}
            />
            <Text
              style={[
                styles.newListText,
                {
                  color: creatingActive
                    ? colors.chipTextSelected
                    : colors.headerText,
                },
              ]}
            >
              {t.home.newList}
            </Text>
          </Pressable>
        )}

        <FlatList
          data={filteredLists}
          keyExtractor={(item) => item.id}
          extraData={[selected, activeListId]}
          renderItem={({ item }) => (
            <ListItem
              {...item}
              selecting={selecting}
              selected={selected.has(item.id)}
              active={item.id === activeListId}
              onPress={() => openList(item.id)}
              onLongPress={() => toggleSelected(item.id)}
            />
          )}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          contentContainerStyle={styles.listContent}
          ListHeaderComponent={
            <View style={styles.header}>
              <ListSearchBar value={search} onChangeText={setSearch} />
              <ListCategoryTabs
                groups={groups}
                selectedGroup={selectedCategory}
                onSelect={setSelectedCategory}
                onLongPressGroup={(group) =>
                  setGroupMenu({ open: true, value: group })
                }
                onAddGroup={() => setEditor({ visible: true })}
              />
            </View>
          }
          ListEmptyComponent={
            !ready ? (
              <ActivityIndicator
                color={colors.accent}
                style={styles.emptyState}
              />
            ) : (
              <View style={styles.emptyState}>
                <Text style={[styles.emptyTitle, { color: colors.headerText }]}>
                  {lists.length === 0 ? t.home.noLists : t.home.noneFound}
                </Text>
                <Text style={[styles.emptyText, { color: colors.subText }]}>
                  {lists.length === 0
                    ? t.home.noListsHint
                    : t.home.noneFoundHint}
                </Text>
              </View>
            )
          }
        />
      </SafeAreaView>

      <ListCreator
        visible={editing.open}
        list={editing.value}
        initialGroup={selectedCategory}
        onClose={() => setEditing((current) => ({ ...current, open: false }))}
        onCreated={() => {}}
      />

      <GroupEditor
        visible={editor.visible}
        group={editor.group}
        onClose={closeEditor}
        onDelete={(group) => askToConfirm({ kind: "group", group })}
        onSaved={(name) => {
          closeEditor();
          setSelectedCategory(name);
        }}
      />
      <ActionMenu
        visible={groupMenu.open}
        title={groupLabel(groupMenu.value, t)}
        onClose={() => setGroupMenu((current) => ({ ...current, open: false }))}
        actions={[
          {
            label: t.home.editGroup,
            icon: "edit",
            onPress: () => setEditor({ visible: true, group: groupMenu.value }),
          },
          {
            label: t.home.deleteGroup,
            icon: "delete",
            danger: true,
            onPress: () =>
              askToConfirm({ kind: "group", group: groupMenu.value }),
          },
        ]}
      />
      <ConfirmDialog
        visible={confirm.open}
        title={
          confirm.value.kind === "group"
            ? t.home.deleteGroupTitle(groupLabel(confirm.value.group, t))
            : t.home.deleteListsTitle(confirm.value.ids.length)
        }
        message={
          confirm.value.kind === "group"
            ? t.home.deleteGroupMessage
            : t.home.deleteListsMessage(confirm.value.ids.length)
        }
        confirmLabel={t.common.delete}
        danger
        onConfirm={() => {
          const target = confirm.value;
          if (target.kind === "group") {
            deleteGroupNow(target.group);
          } else {
            deleteLists(target.ids);
            clearSelection();
          }
        }}
        onClose={() => setConfirm((current) => ({ ...current, open: false }))}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    minHeight: 50,
    paddingTop: 4,
    paddingBottom: 6,
  },
  title: {
    fontSize: 29,
    lineHeight: 36,
    fontWeight: "900",
    letterSpacing: -0.5,
  },
  header: {
    paddingHorizontal: 16,
  },
  topActions: { flexDirection: "row", alignItems: "center", gap: 4 },
  iconButton: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  selectionCount: {
    flex: 1,
    marginLeft: 12,
    fontSize: 20,
    fontWeight: "600",
  },
  listContent: { paddingBottom: 16 },
  newList: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginHorizontal: 12,
    marginTop: 4,
    marginBottom: 8,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 12,
  },
  newListText: { fontSize: 16, fontWeight: "600" },
  emptyState: {
    alignItems: "center",
    paddingHorizontal: 24,
    paddingTop: 56,
  },
  emptyTitle: {
    marginBottom: 6,
    fontSize: 17,
    fontWeight: "600",
  },
  emptyText: {
    fontSize: 14,
    textAlign: "center",
  },
});
