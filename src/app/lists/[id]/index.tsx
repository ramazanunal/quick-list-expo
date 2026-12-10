import { useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  type TextInputInstance,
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
import { Image } from "expo-image";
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
import { useFontScale, useWhatsAppColors } from "@/constants/whatsapp";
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
import { useChatColors } from "@/lib/chat-theme";
import { addToPhoneCalendar } from "@/lib/reminders";
import { offsetSentence } from "@/lib/reminder-offsets";
import { nextOccurrence, repeatLabel } from "@/lib/repeat";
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
  const chat = useChatColors();
  const fontScale = useFontScale();
  const {
    lists,
    addItem,
    sendAttachments,
    toggleItem,
    deleteItems,
    ensureLinkPreview,
    editItemText,
  } = useLists();
  const list = lists.find((l) => l.id === id);
  const { items, loading } = useListItems(id);
  const { uploads, retry, dismiss } = useUploads(id);
  const [attachOpen, setAttachOpen] = useState(false);
  const [eventOpen, setEventOpen] = useState(false);
  const [recording, setRecording] = useState(false);
  const [viewing, setViewing] = useState<Attachment | null>(null);
  const { createEvent, saveEvent, dialogs: eventDialogs } = useEventCreator();
  // The event being edited; kept while the dialog fades out.
  const [editing, setEditing] = useState<{
    open: boolean;
    item?: ListEntry;
  }>({ open: false });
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
  // One event or one text-only item can be edited.
  const editable =
    selectedItems.length === 1 &&
    (selectedItems[0].remindAt !== undefined ||
      (!selectedItems[0].attachment && selectedItems[0].text))
      ? selectedItems[0]
      : undefined;
  // A text item being edited in the input bar, like WhatsApp's edit.
  const [editingText, setEditingText] = useState<ListEntry | null>(null);
  const inputRef = useRef<TextInputInstance>(null);

  const cancelEdit = () => {
    setEditingText(null);
    setInput("");
  };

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
      : `${item.text}\n${formatDate.eventDay(item.remindAt)} · ${formatDate.time(item.remindAt)}${item.repeat ? ` · ${repeatLabel(item.repeat).toLowerCase()}` : ""}`;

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

    if (editingText) {
      if (text !== editingText.text) {
        const isLast = items.at(-1)?.id === editingText.id;
        editItemText(id, editingText, text, isLast ? text : undefined);
      }
      cancelEdit();
      return;
    }
    addItem(id, text);
    setInput("");
  };

  return (
    <View style={[styles.container, { backgroundColor: chat.wallpaper }]}>
      {chat.wallpaperImage && (
        <Image
          source={chat.wallpaperImage}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          accessibilityIgnoresInvertColors
        />
      )}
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
              <Icon name="close" color={colors.headerIcon} />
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
                <Icon name="copy" color={colors.headerIcon} />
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
                  <Icon name="share" color={colors.headerIcon} />
                )}
              </Pressable>
            )}
            {editable && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={
                  editable.remindAt !== undefined ? "Edit event" : "Edit item"
                }
                hitSlop={6}
                onPress={() => {
                  if (editable.remindAt !== undefined) {
                    setEditing({ open: true, item: editable });
                  } else {
                    setEditingText(editable);
                    setInput(editable.text);
                    inputRef.current?.focus();
                  }
                  clearSelection();
                }}
                style={styles.iconButton}
              >
                <Icon name="edit" color={colors.headerIcon} />
              </Pressable>
            )}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Delete ${selected.size} selected items`}
              hitSlop={12}
              onPress={confirmDelete}
              style={styles.iconButton}
            >
              <Icon name="delete" color={colors.headerIcon} />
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
              <Icon name="back" color={colors.headerIcon} />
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
                <Icon name="close" color={colors.icon} />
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
              <Icon name="back" color={colors.headerIcon} />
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
              <Icon name="media" color={colors.headerIcon} />
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Search"
              hitSlop={6}
              onPress={() => setSearching(true)}
              style={styles.iconButton}
            >
              <Icon name="search" color={colors.headerIcon} />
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
                      { backgroundColor: chat.bubble },
                    ]}
                  >
                    <View style={styles.uploadRow}>
                      <Icon
                        name={UPLOAD_ICONS[upload.file.kind]}
                        size={22}
                        color={colors.icon}
                      />
                      <Text
                        numberOfLines={1}
                        style={[styles.uploadName, { color: chat.bubbleText }]}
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
                          <Icon name="close" size={22} color={colors.icon} />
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
            // Repeating events show their next occurrence.
            const eventAt = isEvent
              ? item.repeat
                ? (nextOccurrence(item.remindAt!, item.repeat, now) ??
                  item.remindAt!)
                : item.remindAt!
              : 0;
            const reminding =
              isEvent && !item.noReminder && !item.done && eventAt > now;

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
                style={[
                  styles.itemRow,
                  isSelected && { backgroundColor: colors.selectedRow },
                ]}
              >
                {({ pressed }) => (
                  <View
                    style={[
                      styles.bubble,
                      item.link && styles.bubbleWithLink,
                      item.attachment && styles.bubbleWithMedia,
                      { backgroundColor: chat.bubble },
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
                            start: new Date(eventAt),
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
                              { fontSize: 15 * fontScale },
                              { color: chat.bubbleText },
                            ]}
                          >
                            {formatDate.eventDay(eventAt)} ·{" "}
                            {formatDate.time(eventAt)}
                            {item.repeat
                              ? ` · ${repeatLabel(item.repeat).toLowerCase()}`
                              : ""}
                          </Text>
                          <Text
                            style={[
                              styles.eventHint,
                              { color: colors.subText },
                            ]}
                          >
                            {reminding
                              ? `Reminder: ${offsetSentence(item.remindBefore ?? 0).toLowerCase()} · `
                              : ""}
                            Tap to add to calendar
                          </Text>
                        </View>
                        {reminding && (
                          <Icon name="bell" size={18} color={colors.icon} />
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
                          {
                            fontSize: 16 * fontScale,
                            lineHeight: 21 * fontScale,
                          },
                          { color: chat.bubbleText },
                          item.done && styles.doneText,
                          item.attachment && styles.mediaCaption,
                        ]}
                      />
                    ) : null}
                    <View style={styles.bubbleMeta}>
                      <Text
                        style={[
                          styles.time,
                          { color: chat.bubbleMeta, fontSize: 11 * fontScale },
                        ]}
                      >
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
            <View>
              {editingText && (
                <View
                  style={[styles.editBanner, { backgroundColor: colors.input }]}
                >
                  <View
                    style={[styles.editBar, { backgroundColor: colors.accent }]}
                  />
                  <View style={styles.editText}>
                    <Text style={[styles.editTitle, { color: colors.accent }]}>
                      Edit item
                    </Text>
                    <Text
                      numberOfLines={1}
                      style={[styles.editOriginal, { color: colors.subText }]}
                    >
                      {editingText.text}
                    </Text>
                  </View>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Cancel editing"
                    hitSlop={10}
                    onPress={cancelEdit}
                  >
                    <Icon name="close" size={22} color={colors.icon} />
                  </Pressable>
                </View>
              )}
              <View style={styles.inputBar}>
                <View
                  style={[styles.inputPill, { backgroundColor: colors.input }]}
                >
                  <TextInput
                    ref={inputRef}
                    accessibilityLabel={
                      editingText ? "Edit item" : "Add an item"
                    }
                    placeholder={editingText ? "Edit item" : "Add an item"}
                    placeholderTextColor={colors.subText}
                    returnKeyType="send"
                    submitBehavior="submit"
                    multiline={false}
                    value={input}
                    onChangeText={setInput}
                    onSubmitEditing={sendItem}
                    style={[
                      styles.input,
                      { color: colors.headerText, fontSize: 16 * fontScale },
                    ]}
                  />
                  {!editingText && (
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
                        color={colors.icon}
                        style={styles.attachIcon}
                      />
                    </Pressable>
                  )}
                  {!canSend && !editingText && (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Create event"
                      hitSlop={6}
                      onPress={() => setEventOpen(true)}
                      style={styles.pillButton}
                    >
                      <Icon name="calendar" size={23} color={colors.icon} />
                    </Pressable>
                  )}
                </View>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={
                    editingText
                      ? "Save"
                      : canSend
                        ? "Add item"
                        : "Record voice note"
                  }
                  accessibilityState={{ disabled: !!editingText && !canSend }}
                  disabled={!!editingText && !canSend}
                  onPress={
                    canSend || editingText ? sendItem : () => setRecording(true)
                  }
                  style={({ pressed }) => [
                    styles.sendButton,
                    { backgroundColor: colors.accent },
                    pressed && styles.pressed,
                    !!editingText && !canSend && styles.disabledButton,
                  ]}
                >
                  <Icon
                    name={editingText ? "check" : canSend ? "send" : "mic"}
                    size={22}
                    color="#FFFFFF"
                    style={canSend && !editingText && styles.sendIcon}
                  />
                </Pressable>
              </View>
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
      <EventDialog
        visible={editing.open}
        editing={
          editing.item && {
            title: editing.item.text,
            at: editing.item.remindAt ?? now,
            remind: !editing.item.noReminder,
            remindBefore: editing.item.remindBefore ?? 0,
            repeat: editing.item.repeat,
          }
        }
        onCreate={(event) =>
          editing.item && saveEvent(id, editing.item.id, event)
        }
        onClose={() => setEditing((current) => ({ ...current, open: false }))}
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
  editBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginHorizontal: 8,
    marginTop: 6,
    paddingVertical: 6,
    paddingRight: 12,
    borderRadius: 12,
    overflow: "hidden",
  },
  editBar: { width: 4, alignSelf: "stretch", borderRadius: 2 },
  editText: { flex: 1, minWidth: 0 },
  editTitle: { fontSize: 13, fontWeight: "600" },
  editOriginal: { fontSize: 14, marginTop: 1 },
  disabledButton: { opacity: 0.5 },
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
  },
  sendIcon: {
    marginLeft: 2,
  },
});
