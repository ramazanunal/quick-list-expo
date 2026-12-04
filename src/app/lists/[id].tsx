import { useEffect, useMemo, useRef, useState } from "react";
import {
  Alert,
  BackHandler,
  FlatList,
  KeyboardAvoidingView,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Stack, router, useLocalSearchParams } from "expo-router";

import { LinkPreviewCard } from "@/components/chat/link-preview-card";
import { LinkifiedText } from "@/components/chat/linkified-text";
import { Icon } from "@/components/ui/icon";
import { ACCENT, useWhatsAppColors } from "@/constants/whatsapp";
import { useListItems, useLists } from "@/data/lists-store";
import type { ListEntry } from "@/data/todo-lists";
import {
  startOfDay,
  useDateFormatter,
  type DateFormatter,
} from "@/lib/date-format";

type Row =
  | { type: "date"; key: string; label: string }
  | { type: "item"; key: string; item: ListEntry };

/** Items in order, with a date row before the first item of each day. */
function buildRows(items: ListEntry[], formatDate: DateFormatter): Row[] {
  const rows: Row[] = [];
  let currentDay: number | null = null;

  for (const item of items) {
    const day = startOfDay(item.createdAt);
    if (day !== currentDay) {
      currentDay = day;
      rows.push({
        type: "date",
        key: `date-${day}`,
        label: formatDate.dayLabel(day),
      });
    }
    rows.push({ type: "item", key: item.id, item });
  }
  return rows;
}

export default function ListPage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const colors = useWhatsAppColors();
  const { lists, addItem, toggleItem, deleteItems, ensureLinkPreview } =
    useLists();
  const list = lists.find((l) => l.id === id);
  const { items, loading } = useListItems(id);

  // Fetch previews for links that don't have one yet (new or older items).
  useEffect(() => {
    for (const item of items) ensureLinkPreview(id, item);
  }, [id, items, ensureLinkPreview]);

  const listRef = useRef<FlatList<Row>>(null);
  const [input, setInput] = useState("");
  const [selected, setSelected] = useState<Set<string>>(() => new Set());

  const formatDate = useDateFormatter();
  const rows = useMemo(() => buildRows(items, formatDate), [items, formatDate]);
  const selecting = selected.size > 0;
  const doneCount = items.filter((item) => item.done).length;
  const canSend = input.trim().length > 0;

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

  const toggleSelected = (itemId: string) =>
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(itemId)) next.delete(itemId);
      else next.add(itemId);
      return next;
    });

  const onPressItem = (item: ListEntry) => {
    if (selecting) toggleSelected(item.id);
    else toggleItem(id, item);
  };

  const confirmDelete = () => {
    const toDelete = items.filter((item) => selected.has(item.id));
    const remaining = items.filter((item) => !selected.has(item.id));
    const count = toDelete.length;

    Alert.alert(
      count === 1 ? "Delete item?" : `Delete ${count} items?`,
      undefined,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: () => {
            deleteItems(id, toDelete, remaining.at(-1)?.text ?? "");
            clearSelection();
          },
        },
      ],
    );
  };

  const sendItem = () => {
    const text = input.trim();
    if (!text) return;

    addItem(id, text);
    setInput("");
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.wallpaper }]}>
      <Stack.Screen options={{ headerShown: false }} />

      <SafeAreaView
        edges={["top"]}
        style={[
          styles.header,
          { backgroundColor: colors.header, borderBottomColor: colors.divider },
        ]}
      >
        {selecting ? (
          <View style={styles.headerRow}>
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
              accessibilityLabel={`Delete ${selected.size} selected items`}
              hitSlop={12}
              onPress={confirmDelete}
              style={styles.iconButton}
            >
              <Icon name="delete" color={colors.headerText} />
            </Pressable>
          </View>
        ) : (
          <View style={styles.headerRow}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Back"
              hitSlop={12}
              onPress={() => router.back()}
              style={styles.backButton}
            >
              <Icon name="back" color={colors.headerText} />
            </Pressable>
            <View
              style={[
                styles.avatar,
                { backgroundColor: list?.iconBackground ?? colors.inputBar },
              ]}
            >
              <Text style={styles.avatarIcon}>{list?.icon ?? "📝"}</Text>
            </View>
            <View style={styles.headerText}>
              <Text
                numberOfLines={1}
                style={[styles.headerTitle, { color: colors.headerText }]}
              >
                {list?.name ?? ""}
              </Text>
              <Text style={[styles.headerSubtitle, { color: colors.subText }]}>
                {doneCount}/{items.length} done
              </Text>
            </View>
          </View>
        )}
      </SafeAreaView>

      <KeyboardAvoidingView style={styles.flex} behavior="padding">
        <FlatList
          ref={listRef}
          data={rows}
          keyExtractor={(row) => row.key}
          extraData={selected}
          style={styles.flex}
          contentContainerStyle={styles.messages}
          keyboardShouldPersistTaps="handled"
          onContentSizeChange={() =>
            listRef.current?.scrollToEnd({ animated: true })
          }
          ListEmptyComponent={
            loading ? undefined : (
              <View style={styles.emptyWrap}>
                <Text
                  style={[
                    styles.pill,
                    { backgroundColor: colors.header, color: colors.subText },
                  ]}
                >
                  No items yet. Type below to add one.
                </Text>
              </View>
            )
          }
          renderItem={({ item: row }) => {
            if (row.type === "date") {
              return (
                <View style={styles.dateRow} accessibilityRole="header">
                  <Text
                    style={[
                      styles.pill,
                      { backgroundColor: colors.header, color: colors.subText },
                    ]}
                  >
                    {row.label}
                  </Text>
                </View>
              );
            }

            const { item } = row;
            const isSelected = selected.has(item.id);

            return (
              <Pressable
                accessibilityRole={selecting ? "button" : "checkbox"}
                accessibilityState={
                  selecting ? { selected: isSelected } : { checked: item.done }
                }
                accessibilityHint={
                  selecting
                    ? "Selects or deselects this item"
                    : "Toggles done. Long press to select items."
                }
                onPress={() => onPressItem(item)}
                onLongPress={() => toggleSelected(item.id)}
                delayLongPress={300}
                style={[styles.itemRow, isSelected && styles.itemRowSelected]}
              >
                {({ pressed }) => (
                  <View
                    style={[
                      styles.bubble,
                      item.link && styles.bubbleWithLink,
                      { backgroundColor: colors.bubble },
                      pressed && !selecting && styles.pressed,
                    ]}
                  >
                    {item.link && (
                      <LinkPreviewCard
                        link={item.link}
                        disabled={selecting}
                        onPress={() => onPressItem(item)}
                        onLongPress={() => toggleSelected(item.id)}
                      />
                    )}
                    <LinkifiedText
                      text={item.text}
                      disabled={selecting}
                      onPress={() => onPressItem(item)}
                      onLongPress={() => toggleSelected(item.id)}
                      style={[
                        styles.bubbleText,
                        { color: colors.bubbleText },
                        item.done && styles.doneText,
                      ]}
                    />
                    <View style={styles.bubbleMeta}>
                      <Text style={[styles.time, { color: colors.subText }]}>
                        {formatDate.time(item.createdAt)}
                      </Text>
                      <Icon
                        name="check"
                        size={15}
                        color={item.done ? colors.tickDone : colors.tick}
                        style={styles.ticks}
                      />
                    </View>
                  </View>
                )}
              </Pressable>
            );
          }}
        />

        <SafeAreaView
          edges={["bottom"]}
          style={{ backgroundColor: colors.inputBar }}
        >
          <View style={styles.inputBar}>
            <TextInput
              accessibilityLabel="Add an item"
              placeholder="Add an item"
              placeholderTextColor={colors.subText}
              returnKeyType="send"
              submitBehavior="submit"
              value={input}
              onChangeText={setInput}
              onSubmitEditing={sendItem}
              style={[
                styles.input,
                { backgroundColor: colors.input, color: colors.headerText },
              ]}
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Add item"
              disabled={!canSend}
              onPress={sendItem}
              style={({ pressed }) => [
                styles.sendButton,
                !canSend && styles.sendDisabled,
                pressed && styles.pressed,
              ]}
            >
              <Icon
                name="send"
                size={22}
                color="#FFFFFF"
                style={styles.sendIcon}
              />
            </Pressable>
          </View>
        </SafeAreaView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  flex: { flex: 1 },
  header: {
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    height: 60,
    paddingHorizontal: 8,
  },
  backButton: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 4,
  },
  iconButton: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  selectionCount: {
    flex: 1,
    marginLeft: 8,
    fontSize: 19,
    fontWeight: "600",
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 10,
  },
  avatarIcon: { fontSize: 20 },
  headerText: { flex: 1, minWidth: 0 },
  headerTitle: { fontSize: 17, fontWeight: "600" },
  headerSubtitle: { fontSize: 13, marginTop: 1 },
  messages: {
    paddingVertical: 12,
    flexGrow: 1,
  },
  dateRow: {
    alignItems: "center",
    marginVertical: 8,
  },
  pill: {
    fontSize: 12.5,
    fontWeight: "500",
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 8,
    overflow: "hidden",
  },
  itemRow: {
    // Full-width row so the selection highlight spans the screen.
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  itemRowSelected: {
    backgroundColor: "rgba(37, 211, 102, 0.22)",
  },
  bubble: {
    alignSelf: "flex-end",
    maxWidth: "82%",
    paddingTop: 6,
    paddingBottom: 4,
    paddingHorizontal: 10,
    borderRadius: 10,
    borderTopRightRadius: 2,
    boxShadow: "0 1px 0.5px rgba(11, 20, 26, 0.13)",
  },
  bubbleWithLink: {
    // Give the preview card room, like WhatsApp.
    width: "82%",
    paddingTop: 4,
    paddingHorizontal: 4,
  },
  bubbleText: { fontSize: 16, lineHeight: 21 },
  doneText: {
    textDecorationLine: "line-through",
    opacity: 0.6,
  },
  bubbleMeta: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-end",
    marginTop: 2,
  },
  time: { fontSize: 11 },
  ticks: {
    marginLeft: 3,
  },
  pressed: { opacity: 0.7 },
  emptyWrap: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  inputBar: {
    flexDirection: "row",
    alignItems: "flex-end",
    paddingHorizontal: 6,
    paddingVertical: 6,
  },
  input: {
    flex: 1,
    minWidth: 0,
    minHeight: 46,
    paddingHorizontal: 18,
    borderRadius: 23,
    fontSize: 16,
  },
  sendButton: {
    width: 46,
    height: 46,
    borderRadius: 23,
    marginLeft: 6,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: ACCENT,
  },
  sendDisabled: { opacity: 0.5 },
  sendIcon: {
    marginLeft: 2,
  },
});
