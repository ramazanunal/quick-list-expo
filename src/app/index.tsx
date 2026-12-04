import { router } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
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
import { Icon } from "@/components/ui/icon";
import { ListItem } from "@/components/ui/list-item";
import { useWhatsAppColors } from "@/constants/whatsapp";
import { ALL_GROUP, useLists } from "@/data/lists-store";

type EditorState = { visible: boolean; group?: string };

export default function Index() {
  const colors = useWhatsAppColors();
  const { ready, lists, groups, deleteGroup, deleteLists } = useLists();
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState(ALL_GROUP);
  const [editor, setEditor] = useState<EditorState>({ visible: false });
  const [creatorVisible, setCreatorVisible] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(() => new Set());
  const insets = useSafeAreaInsets();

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

  const confirmDeleteLists = () => {
    const ids = [...selected];
    const count = ids.length;
    Alert.alert(
      count === 1 ? "Delete this list?" : `Delete ${count} lists?`,
      "All items in " +
        (count === 1 ? "this list" : "these lists") +
        " will be deleted too.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: () => {
            deleteLists(ids);
            clearSelection();
          },
        },
      ],
    );
  };

  const closeEditor = () =>
    setEditor((current) => ({ ...current, visible: false }));

  const confirmDelete = (group: string) => {
    Alert.alert(
      `Delete "${group}"?`,
      "The lists in this group won't be deleted. They stay in All.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: () => {
            deleteGroup(group);
            closeEditor();
            if (selectedCategory === group) setSelectedCategory(ALL_GROUP);
          },
        },
      ],
    );
  };

  const showGroupActions = (group: string) => {
    Alert.alert(group, undefined, [
      {
        text: "Edit group",
        onPress: () => setEditor({ visible: true, group }),
      },
      {
        text: "Delete group",
        style: "destructive",
        onPress: () => confirmDelete(group),
      },
      { text: "Cancel", style: "cancel" },
    ]);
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
              <Icon name="close" color={colors.headerText} />
            </Pressable>
            <Text style={[styles.selectionCount, { color: colors.headerText }]}>
              {selected.size}
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Delete ${selected.size} selected lists`}
              hitSlop={12}
              onPress={confirmDeleteLists}
              style={styles.iconButton}
            >
              <Icon name="delete" color={colors.headerText} />
            </Pressable>
          </View>
        ) : (
          <View style={styles.topBar}>
            <Text style={[styles.title, { color: colors.accent }]}>
              Quick List
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Settings"
              hitSlop={12}
              onPress={() => router.push("/settings")}
              style={styles.iconButton}
            >
              <Icon name="settings" color={colors.headerText} />
            </Pressable>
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
                onLongPressGroup={showGroupActions}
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
        onDelete={confirmDelete}
        onSaved={(name) => {
          closeEditor();
          setSelectedCategory(name);
        }}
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
