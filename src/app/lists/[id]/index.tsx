import { useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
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

import { AttachSheet, type AttachChoice } from "@/components/chat/attach-sheet";
import { AttachmentView, MEDIA_WIDTH } from "@/components/chat/attachment-view";
import { EventDialog } from "@/components/chat/event-dialog";
import { LinkPreviewCard } from "@/components/chat/link-preview-card";
import { LinkifiedText } from "@/components/chat/linkified-text";
import { MediaViewer } from "@/components/chat/media-viewer";
import { VoiceRecorderBar } from "@/components/chat/voice-recorder";
import { ConfirmDialog } from "@/components/ui/dialogs";
import { Icon, type IconName } from "@/components/ui/icon";
import { ACCENT, useWhatsAppColors } from "@/constants/whatsapp";
import {
  itemPreview,
  useListItems,
  useLists,
  useUploads,
  type Upload,
} from "@/data/lists-store";
import type { Attachment, ListEntry } from "@/data/todo-lists";
import {
  pickDocuments,
  pickFromCamera,
  pickFromGallery,
  type PickedFile,
} from "@/lib/attachments";
import { useEventCreator } from "@/hooks/use-event-creator";
import { addToPhoneCalendar } from "@/lib/reminders";
import { copyText, shareAttachment, shareText } from "@/lib/share";
import {
  startOfDay,
  useDateFormatter,
  type DateFormatter,
} from "@/lib/date-format";

type Row =
  | { type: "date"; key: string; label: string }
  | { type: "item"; key: string; item: ListEntry }
  | { type: "upload"; key: string; upload: Upload };

const UPLOAD_ICONS: Record<PickedFile["kind"], IconName> = {
  image: "gallery",
  video: "video",
  audio: "mic",
  file: "file",
};

/** True if the item's text, file name or link matches the search. */
function matches(item: ListEntry, query: string) {
  return [
    item.text,
    item.attachment?.name,
    item.attachment?.voice ? "voice message" : undefined,
    item.link?.title,
    item.link?.siteName,
    item.link?.url,
  ].some((field) => field?.toLowerCase().includes(query));
}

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
  const {
    lists,
    addItem,
    sendAttachments,
    toggleItem,
    deleteItems,
    ensureLinkPreview,
  } = useLists();
  const list = lists.find((l) => l.id === id);
  const { items, loading } = useListItems(id);
  const { uploads, retry, dismiss } = useUploads(id);
  const [attachOpen, setAttachOpen] = useState(false);
  const [eventOpen, setEventOpen] = useState(false);
  const [recording, setRecording] = useState(false);
  const [viewing, setViewing] = useState<Attachment | null>(null);
  const { createEvent, dialogs: eventDialogs } = useEventCreator();
  // What's being deleted is kept while the dialog fades out.
  const [deleteConfirm, setDeleteConfirm] = useState({
    open: false,
    ids: [] as string[],
    withFiles: false,
  });
  // Current time for "is this event still ahead?", refreshed every minute.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(timer);
  }, []);

  // Fetch previews for links that don't have one yet (new or older items).
  useEffect(() => {
    for (const item of items) ensureLinkPreview(id, item);
  }, [id, items, ensureLinkPreview]);

  const listRef = useRef<FlatList<Row>>(null);
  const [input, setInput] = useState("");
  const [selected, setSelected] = useState<Set<string>>(() => new Set());
  const [searching, setSearching] = useState(false);
  const [search, setSearch] = useState("");
  const query = searching ? search.trim().toLowerCase() : "";

  const formatDate = useDateFormatter();
  const rows = useMemo<Row[]>(
    () =>
      query
        ? buildRows(
            items.filter((item) => matches(item, query)),
            formatDate,
          )
        : [
            ...buildRows(items, formatDate),
            // Uploads in progress show at the end, like messages being sent.
            ...uploads.map((upload) => ({
              type: "upload" as const,
              key: `upload-${upload.id}`,
              upload,
            })),
          ],
    [items, formatDate, uploads, query],
  );
  const selecting = selected.size > 0;
  const selectedItems = items.filter((item) => selected.has(item.id));
  // Copy works on text; share sends text, or one photo, video or file.
  const textOnly =
    selectedItems.length > 0 &&
    selectedItems.every((item) => !item.attachment && item.text);
  const canShare =
    textOnly || (selectedItems.length === 1 && !!selectedItems[0].attachment);
  const [sharing, setSharing] = useState(false);
  // Photos and videos, in order, to swipe through in the viewer.
  const media = useMemo(
    () =>
      items.flatMap((item) =>
        item.attachment?.kind === "image" || item.attachment?.kind === "video"
          ? [item.attachment]
          : [],
      ),
    [items],
  );
  const doneCount = items.filter((item) => item.done).length;
  const canSend = input.trim().length > 0;

  const clearSelection = () => setSelected(new Set());

  const closeSearch = () => {
    setSearching(false);
    setSearch("");
  };

  // Android back button leaves selection mode, then search, like WhatsApp.
  useEffect(() => {
    if (!selecting && !searching) return;
    const subscription = BackHandler.addEventListener(
      "hardwareBackPress",
      () => {
        if (selecting) setSelected(new Set());
        else {
          setSearching(false);
          setSearch("");
        }
        return true;
      },
    );
    return () => subscription.remove();
  }, [selecting, searching]);

  const openMedia = () =>
    router.push({ pathname: "/lists/[id]/media", params: { id } });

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
    setDeleteConfirm({
      open: true,
      ids: toDelete.map((item) => item.id),
      withFiles: toDelete.some((item) => item.attachment),
    });
  };

  const deleteSelected = () => {
    const ids = new Set(deleteConfirm.ids);
    const toDelete = items.filter((item) => ids.has(item.id));
    const last = items.filter((item) => !ids.has(item.id)).at(-1);
    deleteItems(id, toDelete, last ? itemPreview(last) : "");
    clearSelection();
  };

  const showError = (title: string) => (error: unknown) => {
    console.warn(title, error);
    Alert.alert(
      title,
      error instanceof Error ? error.message : "Please try again.",
    );
  };

  /** An item as plain text, with the date and time for events. */
  const itemText = (item: ListEntry) =>
    item.remindAt === undefined
      ? item.text
      : `${item.text}\n${formatDate.eventDay(item.remindAt)} · ${formatDate.time(item.remindAt)}`;

  const copySelected = () => {
    copyText(selectedItems.map(itemText).join("\n"))
      .then(clearSelection)
      .catch(showError("Couldn't copy"));
  };

  const shareSelected = () => {
    const [first] = selectedItems;
    const share = first?.attachment
      ? shareAttachment(first.attachment)
      : shareText(selectedItems.map(itemText).join("\n"));
    setSharing(true);
    share
      .then(clearSelection)
      .catch(showError("Couldn't share"))
      .finally(() => setSharing(false));
  };

  const onAttach = (choice: AttachChoice) => {
    if (choice === "event") {
      setEventOpen(true);
      return;
    }
    const pick =
      choice === "camera"
        ? pickFromCamera()
        : choice === "gallery"
          ? pickFromGallery()
          : pickDocuments(choice === "audio" ? "audio" : undefined);
    pick
      .then((files) => {
        if (files.length > 0) sendAttachments(id, files);
      })
      .catch(showError("Couldn't add the attachment"));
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
            {textOnly && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Copy text"
                hitSlop={6}
                onPress={copySelected}
                style={styles.iconButton}
              >
                <Icon name="copy" color={colors.headerText} />
              </Pressable>
            )}
            {canShare && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Share"
                accessibilityState={{ busy: sharing }}
                disabled={sharing}
                hitSlop={6}
                onPress={shareSelected}
                style={styles.iconButton}
              >
                {sharing ? (
                  <ActivityIndicator color={colors.headerText} />
                ) : (
                  <Icon name="share" color={colors.headerText} />
                )}
              </Pressable>
            )}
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
        ) : searching ? (
          <View style={styles.headerRow}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close search"
              hitSlop={12}
              onPress={closeSearch}
              style={styles.backButton}
            >
              <Icon name="back" color={colors.headerText} />
            </Pressable>
            <TextInput
              accessibilityLabel="Search this list"
              placeholder="Search…"
              placeholderTextColor={colors.subText}
              autoFocus
              returnKeyType="search"
              value={search}
              onChangeText={setSearch}
              style={[styles.searchInput, { color: colors.headerText }]}
            />
            {search.length > 0 && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Clear search"
                hitSlop={12}
                onPress={() => setSearch("")}
                style={styles.iconButton}
              >
                <Icon name="close" color={colors.subText} />
              </Pressable>
            )}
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
            <Pressable
              accessibilityRole="button"
              accessibilityHint="Opens media, links and docs"
              onPress={openMedia}
              style={styles.headerInfo}
            >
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
                <Text
                  style={[styles.headerSubtitle, { color: colors.subText }]}
                >
                  {doneCount}/{items.length} done
                </Text>
              </View>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Media, links and docs"
              hitSlop={6}
              onPress={openMedia}
              style={styles.iconButton}
            >
              <Icon name="media" color={colors.headerText} />
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Search"
              hitSlop={6}
              onPress={() => setSearching(true)}
              style={styles.iconButton}
            >
              <Icon name="search" color={colors.headerText} />
            </Pressable>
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
            loading || (searching && !query) ? undefined : (
              <View style={styles.emptyWrap}>
                <Text
                  style={[
                    styles.pill,
                    { backgroundColor: colors.header, color: colors.subText },
                  ]}
                >
                  {query
                    ? `No items match “${search.trim()}”.`
                    : "No items yet. Type below to add one."}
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

            if (row.type === "upload") {
              const { upload } = row;
              return (
                <View style={styles.itemRow}>
                  <View
                    style={[
                      styles.bubble,
                      styles.uploadBubble,
                      { backgroundColor: colors.bubble },
                    ]}
                  >
                    <View style={styles.uploadRow}>
                      <Icon
                        name={UPLOAD_ICONS[upload.file.kind]}
                        size={22}
                        color={colors.subText}
                      />
                      <Text
                        numberOfLines={1}
                        style={[
                          styles.uploadName,
                          { color: colors.bubbleText },
                        ]}
                      >
                        {upload.file.voice ? "Voice message" : upload.file.name}
                      </Text>
                    </View>
                    {upload.error ? (
                      <View style={styles.uploadRow}>
                        <Text
                          style={[styles.uploadError, { color: colors.danger }]}
                        >
                          {upload.error}
                        </Text>
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel="Retry upload"
                          hitSlop={8}
                          onPress={() => retry(upload.id)}
                        >
                          <Icon name="retry" size={22} color={colors.accent} />
                        </Pressable>
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel="Cancel upload"
                          hitSlop={8}
                          onPress={() => dismiss(upload.id)}
                        >
                          <Icon name="close" size={22} color={colors.subText} />
                        </Pressable>
                      </View>
                    ) : (
                      <View
                        accessibilityLabel={`Uploading, ${Math.round(upload.progress * 100)}%`}
                        style={[
                          styles.track,
                          { backgroundColor: colors.divider },
                        ]}
                      >
                        <View
                          style={[
                            styles.trackFill,
                            {
                              backgroundColor: colors.accent,
                              width: `${Math.max(upload.progress, 0.03) * 100}%`,
                            },
                          ]}
                        />
                      </View>
                    )}
                  </View>
                </View>
              );
            }

            const { item } = row;
            const isSelected = selected.has(item.id);
            const isEvent = item.remindAt !== undefined;
            const reminding =
              isEvent && !item.noReminder && !item.done && item.remindAt! > now;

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
                      item.attachment && styles.bubbleWithMedia,
                      { backgroundColor: colors.bubble },
                      pressed && !selecting && styles.pressed,
                    ]}
                  >
                    {item.attachment && (
                      <AttachmentView
                        attachment={item.attachment}
                        disabled={selecting}
                        onOpenMedia={setViewing}
                        onLongPress={() => toggleSelected(item.id)}
                      />
                    )}
                    {isEvent && (
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="Add event to phone calendar"
                        disabled={selecting}
                        onPress={() =>
                          addToPhoneCalendar({
                            title: item.text,
                            start: new Date(item.remindAt!),
                          }).catch(showError("Couldn't add to your calendar"))
                        }
                        onLongPress={() => toggleSelected(item.id)}
                        style={[
                          styles.eventCard,
                          { backgroundColor: colors.linkCard },
                        ]}
                      >
                        <View style={styles.eventIcon}>
                          <Icon name="calendar" size={22} color="#FFFFFF" />
                        </View>
                        <View style={styles.eventText}>
                          <Text
                            style={[
                              styles.eventWhen,
                              { color: colors.bubbleText },
                            ]}
                          >
                            {formatDate.eventDay(item.remindAt!)} ·{" "}
                            {formatDate.time(item.remindAt!)}
                          </Text>
                          <Text
                            style={[
                              styles.eventHint,
                              { color: colors.subText },
                            ]}
                          >
                            {reminding ? "Reminder on · " : ""}Tap to add to
                            calendar
                          </Text>
                        </View>
                        {reminding && (
                          <Icon name="bell" size={18} color={colors.subText} />
                        )}
                      </Pressable>
                    )}
                    {item.link && (
                      <LinkPreviewCard
                        link={item.link}
                        disabled={selecting}
                        onPress={() => onPressItem(item)}
                        onLongPress={() => toggleSelected(item.id)}
                      />
                    )}
                    {item.text ? (
                      <LinkifiedText
                        text={item.text}
                        disabled={selecting}
                        onPress={() => onPressItem(item)}
                        onLongPress={() => toggleSelected(item.id)}
                        style={[
                          styles.bubbleText,
                          { color: colors.bubbleText },
                          item.done && styles.doneText,
                          item.attachment && styles.mediaCaption,
                        ]}
                      />
                    ) : null}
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
          {searching ? null : recording ? (
            <VoiceRecorderBar
              onSend={(file) => {
                setRecording(false);
                sendAttachments(id, [file]);
              }}
              onCancel={() => setRecording(false)}
              onError={(message) => {
                setRecording(false);
                Alert.alert("Voice note", message);
              }}
            />
          ) : (
            <View style={styles.inputBar}>
              <View
                style={[styles.inputPill, { backgroundColor: colors.input }]}
              >
                <TextInput
                  accessibilityLabel="Add an item"
                  placeholder="Add an item"
                  placeholderTextColor={colors.subText}
                  returnKeyType="send"
                  submitBehavior="submit"
                  multiline={false}
                  value={input}
                  onChangeText={setInput}
                  onSubmitEditing={sendItem}
                  style={[styles.input, { color: colors.headerText }]}
                />
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Attach"
                  hitSlop={6}
                  onPress={() => setAttachOpen(true)}
                  style={styles.pillButton}
                >
                  <Icon
                    name="attach"
                    size={24}
                    color={colors.subText}
                    style={styles.attachIcon}
                  />
                </Pressable>
                {!canSend && (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Create event"
                    hitSlop={6}
                    onPress={() => setEventOpen(true)}
                    style={styles.pillButton}
                  >
                    <Icon name="calendar" size={23} color={colors.subText} />
                  </Pressable>
                )}
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={canSend ? "Add item" : "Record voice note"}
                onPress={canSend ? sendItem : () => setRecording(true)}
                style={({ pressed }) => [
                  styles.sendButton,
                  pressed && styles.pressed,
                ]}
              >
                <Icon
                  name={canSend ? "send" : "mic"}
                  size={22}
                  color="#FFFFFF"
                  style={canSend && styles.sendIcon}
                />
              </Pressable>
            </View>
          )}
        </SafeAreaView>
      </KeyboardAvoidingView>

      <AttachSheet
        visible={attachOpen}
        onSelect={onAttach}
        onClose={() => setAttachOpen(false)}
      />
      <EventDialog
        visible={eventOpen}
        onCreate={(event) => createEvent(id, event)}
        onClose={() => setEventOpen(false)}
      />
      <MediaViewer
        attachment={viewing}
        items={media}
        onClose={() => setViewing(null)}
      />
      <ConfirmDialog
        visible={deleteConfirm.open}
        title={
          deleteConfirm.ids.length === 1
            ? "Delete item?"
            : `Delete ${deleteConfirm.ids.length} items?`
        }
        message={
          deleteConfirm.withFiles
            ? "Photos, videos, voice notes and files in them will be deleted too."
            : undefined
        }
        confirmLabel="Delete"
        danger
        onConfirm={deleteSelected}
        onClose={() =>
          setDeleteConfirm((current) => ({ ...current, open: false }))
        }
      />
      {eventDialogs}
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
  headerInfo: {
    flex: 1,
    minWidth: 0,
    flexDirection: "row",
    alignItems: "center",
  },
  headerText: { flex: 1, minWidth: 0 },
  searchInput: { flex: 1, fontSize: 17, paddingVertical: 8 },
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
  bubbleWithMedia: {
    paddingTop: 4,
    paddingHorizontal: 4,
  },
  mediaCaption: {
    maxWidth: MEDIA_WIDTH,
    paddingHorizontal: 4,
    paddingTop: 4,
  },
  eventCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 8,
    borderRadius: 8,
    marginBottom: 4,
    minWidth: 220,
  },
  eventIcon: {
    width: 40,
    height: 40,
    borderRadius: 8,
    backgroundColor: "#E5384D",
    alignItems: "center",
    justifyContent: "center",
  },
  eventText: { flex: 1 },
  eventWhen: { fontSize: 15, fontWeight: "600" },
  eventHint: { fontSize: 12, marginTop: 2 },
  uploadBubble: { width: MEDIA_WIDTH + 8, gap: 10, paddingVertical: 10 },
  uploadRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  uploadName: { flex: 1, fontSize: 15 },
  uploadError: { flex: 1, fontSize: 14 },
  track: { height: 4, borderRadius: 2, overflow: "hidden" },
  trackFill: { height: 4, borderRadius: 2 },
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
  inputPill: {
    flex: 1,
    minWidth: 0,
    minHeight: 46,
    borderRadius: 23,
    flexDirection: "row",
    alignItems: "center",
    paddingRight: 6,
  },
  input: {
    flex: 1,
    minWidth: 0,
    minHeight: 46,
    paddingLeft: 18,
    paddingRight: 4,
    fontSize: 16,
  },
  pillButton: {
    width: 38,
    height: 46,
    alignItems: "center",
    justifyContent: "center",
  },
  // Tilted like WhatsApp's paperclip.
  attachIcon: { transform: [{ rotate: "-45deg" }] },
  sendButton: {
    width: 46,
    height: 46,
    borderRadius: 23,
    marginLeft: 6,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: ACCENT,
  },
  sendIcon: {
    marginLeft: 2,
  },
});
