import * as Notifications from "expo-notifications";
import { router, type Href } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  BackHandler,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import {
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";

import { GroupEditor } from "@/components/list-hub/group-editor";
import { ListCategoryTabs } from "@/components/list-hub/list-category-tabs";
import { ListCreator } from "@/components/list-hub/list-creator";
import { ListSearchBar } from "@/components/list-hub/list-search-bar";
import { ActionMenu, ConfirmDialog } from "@/components/ui/dialogs";
import { Icon } from "@/components/ui/icon";
import { ListItem } from "@/components/ui/list-item";
import { useWhatsAppColors } from "@/constants/whatsapp";
import { ALL_GROUP, useLists } from "@/data/lists-store";
import { reminderData } from "@/lib/reminders";

type EditorState = { visible: boolean; group?: string };
type ConfirmTarget =
  { kind: "group"; group: string } | { kind: "lists"; ids: string[] };
// Content stays set while a dialog fades out; only `open` changes on close.
type DialogState<T> = { open: boolean; value: T };

export default function Index() {
  const colors = useWhatsAppColors();
  const { ready, lists, groups, deleteGroup, deleteLists } = useLists();
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState(ALL_GROUP);
  const [editor, setEditor] = useState<EditorState>({ visible: false });
  const [creatorVisible, setCreatorVisible] = useState(false);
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
  const insets = useSafeAreaInsets();

  // Tapping an event reminder opens its list, also when it launched the app.
  const notificationResponse = Notifications.useLastNotificationResponse();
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
              accessibilityLabel="Cancel selection"
              hitSlop={12}
              onPress={clearSelection}
              style={styles.iconButton}
            >
              <Icon name="close" color={colors.headerIcon} />
            </Pressable>
            <Text style={[styles.selectionCount, { color: colors.headerText }]}>
              {selected.size}
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Delete ${selected.size} selected lists`}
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
              Quick List
            </Text>
            <View style={styles.topActions}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Calendar"
                hitSlop={12}
                onPress={() => router.push("/calendar")}
                style={styles.iconButton}
              >
                <Icon name="calendar" color={colors.headerIcon} />
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Settings"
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

        <FlatList
          data={filteredLists}
          keyExtractor={(item) => item.id}
          extraData={selected}
          renderItem={({ item }) => (
            <ListItem
              {...item}
              selecting={selecting}
              selected={selected.has(item.id)}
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
                  {lists.length === 0 ? "No lists yet" : "No lists found"}
                </Text>
                <Text style={[styles.emptyText, { color: colors.subText }]}>
                  {lists.length === 0
                    ? "Tap + to create your first list."
                    : "Try another search or choose a different filter."}
                </Text>
              </View>
            )
          }
        />
      </SafeAreaView>

      {!selecting && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="New list"
          onPress={() => setCreatorVisible(true)}
          style={({ pressed }) => [
            styles.fab,
            { backgroundColor: colors.accent, bottom: 20 + insets.bottom },
            pressed && styles.fabPressed,
          ]}
        >
          <Icon name="newList" size={26} color={colors.badgeText} />
        </Pressable>
      )}

      <ListCreator
        visible={creatorVisible}
        initialGroup={selectedCategory}
        onClose={() => setCreatorVisible(false)}
        onCreated={(id) => {
          setCreatorVisible(false);
          setSearch("");
          router.push({ pathname: "/lists/[id]", params: { id } });
        }}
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
        title={groupMenu.value}
        onClose={() => setGroupMenu((current) => ({ ...current, open: false }))}
        actions={[
          {
            label: "Edit group",
            icon: "edit",
            onPress: () => setEditor({ visible: true, group: groupMenu.value }),
          },
          {
            label: "Delete group",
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
            ? `Delete "${confirm.value.group}"?`
            : confirm.value.ids.length === 1
              ? "Delete this list?"
              : `Delete ${confirm.value.ids.length} lists?`
        }
        message={
          confirm.value.kind === "group"
            ? "The lists in this group won't be deleted. They stay in All."
            : `All items in ${confirm.value.ids.length === 1 ? "this list" : "these lists"} will be deleted too.`
        }
        confirmLabel="Delete"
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
    fontSize: 26,
    lineHeight: 32,
    fontWeight: "700",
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
  listContent: {
    // Leave room so the floating button doesn't cover the last row.
    paddingBottom: 96,
  },
  fab: {
    position: "absolute",
    right: 16,
    width: 56,
    height: 56,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    boxShadow: "0 3px 8px rgba(0, 0, 0, 0.2)",
  },
  fabPressed: {
    opacity: 0.85,
  },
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
