import { useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  type TextInputInstance,
  type ViewInstance,
  BackHandler,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Image } from "expo-image";
import { Stack, router, type Href } from "expo-router";

import { useVerifyEmail } from "@/components/auth/verify-email";
import {
  AttachSheet,
  type AttachAnchor,
  type AttachChoice,
} from "@/components/chat/attach-sheet";
import { AttachmentView, MEDIA_WIDTH } from "@/components/chat/attachment-view";
import { EventDialog } from "@/components/chat/event-dialog";
import { ICONS, ListCreator } from "@/components/list-hub/list-creator";
import { LinkPreviewCard } from "@/components/chat/link-preview-card";
import { LinkifiedText } from "@/components/chat/linkified-text";
import { splitLinks } from "@/lib/links";
import { MediaViewer } from "@/components/chat/media-viewer";
import { VoiceRecorderBar } from "@/components/chat/voice-recorder";
import { ConfirmDialog } from "@/components/ui/dialogs";
import { Icon, type IconName } from "@/components/ui/icon";
import {
  useFontScale,
  useIconBackground,
  useWhatsAppColors,
} from "@/constants/whatsapp";
import {
  itemPreview,
  useListItems,
  useLists,
  useUploads,
  type Upload,
} from "@/data/lists-store";
import type { Attachment, ListEntry } from "@/data/todo-lists";
import { Alert } from "@/lib/alert";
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
import {
  canShareText,
  copyText,
  downloadsFiles,
  shareAttachment,
  shareText,
} from "@/lib/share";
import {
  startOfDay,
  useDateFormatter,
  type DateFormatter,
} from "@/lib/date-format";
import { lowerFirst, useStrings } from "@/lib/i18n";
import { useWideLayout } from "@/lib/wide-layout";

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

/** Longest name a list gets from its first item, cut at a word. */
const NAME_LENGTH = 40;

/**
 * A list name from the first item's text: one line, not too long, without
 * links. Empty when the item is only a link (the list is then untitled).
 */
function listNameFrom(text?: string) {
  const line = splitLinks(text ?? "")
    .filter((part) => !part.url)
    .map((part) => part.text)
    .join("")
    .replace(/\s+/g, " ")
    .trim();
  if (line.length <= NAME_LENGTH) return line;
  const cut = line.slice(0, NAME_LENGTH);
  const space = cut.lastIndexOf(" ");
  return `${(space > NAME_LENGTH / 2 ? cut.slice(0, space) : cut).trim()}…`;
}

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

type ListChatProps = {
  /** The list to show; left out on the Create list page. */
  listId?: string;
  /**
   * The Create list page: no list yet. The first thing sent creates one,
   * named after it, and everything after goes into that list.
   */
  creating?: boolean;
  /** Changing it starts over with a new, empty list (web "New list"). */
  freshKey?: string;
};

/**
 * A list as a chat, like a WhatsApp conversation: items are messages, added
 * from the input bar at the bottom.
 */
export function ListChat({
  listId,
  creating = false,
  freshKey,
}: ListChatProps) {
  const t = useStrings();
  const wide = useWideLayout();
  // On the Create list page, the list made by the first item sent.
  const [created, setCreated] = useState<{ id?: string; key?: string }>({});
  const createdId = created.key === freshKey ? created.id : undefined;
  const id = creating ? createdId : listId;
  const colors = useWhatsAppColors();
  const iconBackground = useIconBackground();
  const chat = useChatColors();
  const fontScale = useFontScale();
  const {
    lists,
    createList,
    addItem,
    sendAttachments,
    deleteItems,
    ensureLinkPreview,
    editItemText,
  } = useLists();
  const list = lists.find((l) => l.id === id);

  /**
   * The list to add to. On the Create list page the first thing sent makes
   * it, named after that item (shortened); the name can be changed later.
   */
  const ensureList = (firstText?: string) => {
    if (id) return id;
    const [{ icon, background }] = ICONS;
    const newId = createList({
      name: listNameFrom(firstText) || t.create.untitled,
      icon,
      iconBackground: background,
      group: "",
    });
    setCreated({ id: newId, key: freshKey });
    return newId;
  };
  const [searching, setSearching] = useState(false);
  // The newest items load first and older ones as the user scrolls up.
  // Searching needs them all.
  const { items, loading, hasMore, loadingMore, loadMore } = useListItems(id, {
    paged: !searching,
  });
  const { uploads, retry, dismiss } = useUploads(id);
  // Files can only be uploaded with a verified email.
  const { requireVerified } = useVerifyEmail();
  const [attachOpen, setAttachOpen] = useState(false);
  // Where the attach button is on screen, so the wide web menu opens by it.
  const attachButton = useRef<ViewInstance>(null);
  const [attachAnchor, setAttachAnchor] = useState<AttachAnchor>();
  const openAttach = () => {
    if (!wide || !attachButton.current) return setAttachOpen(true);
    attachButton.current.measureInWindow((x, y, width) => {
      setAttachAnchor({ right: x + width, top: y });
      setAttachOpen(true);
    });
  };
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
    if (!id) return;
    for (const item of items) ensureLinkPreview(id, item);
  }, [id, items, ensureLinkPreview]);

  const listRef = useRef<FlatList<Row>>(null);
  const [input, setInput] = useState("");
  const [selected, setSelected] = useState<Set<string>>(() => new Set());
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
  // The list is inverted, so it opens at the newest item without scrolling:
  // the first row sits at the bottom, next to the input bar.
  const newestFirst = useMemo(() => [...rows].reverse(), [rows]);
  const selecting = selected.size > 0;
  const selectedItems = items.filter((item) => selected.has(item.id));
  // Copy works on text; share sends text, or one photo, video or file.
  const textOnly =
    selectedItems.length > 0 &&
    selectedItems.every((item) => !item.attachment && item.text);
  const canShare =
    (textOnly && canShareText) ||
    (selectedItems.length === 1 && !!selectedItems[0].attachment);
  // On the web a file is downloaded rather than shared.
  const downloading = downloadsFiles && !!selectedItems[0]?.attachment;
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

  /** Create list page: leave the list just made and start a new one. */
  const startOver = () => {
    setCreated({});
    setSelected(new Set());
    setSearching(false);
    setSearch("");
    setEditingText(null);
    setInput("");
  };

  // If the list made here is deleted (from the Lists page), start over.
  const seenCreated = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (!creating || !createdId) return;
    if (list) seenCreated.current = createdId;
    else if (seenCreated.current === createdId) setCreated({});
  }, [creating, createdId, list]);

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

  // On phones the Create list page is a main page like Lists: one color
  // from its header to the tab bar, without the chat wallpaper.
  const appPage = creating && !wide;

  // Holding the list's title opens the same edit form as on the Lists page.
  const [editingList, setEditingList] = useState(false);
  const editList = () => {
    if (list) setEditingList(true);
  };

  const openMedia = () => {
    if (id) router.push({ pathname: "/lists/[id]/media", params: { id } });
  };

  const toggleSelected = (itemId: string) =>
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(itemId)) next.delete(itemId);
      else next.add(itemId);
      return next;
    });

  // A tap only does something while selecting; long press starts that.
  const onPressItem = (item: ListEntry) => {
    if (selecting) toggleSelected(item.id);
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
    if (id) deleteItems(id, toDelete, last ? itemPreview(last) : "");
    clearSelection();
  };

  const showError = (title: string) => (error: unknown) => {
    console.warn(title, error);
    Alert.alert(
      title,
      error instanceof Error ? error.message : t.common.tryAgain,
    );
  };

  /** An item as plain text, with the date and time for events. */
  const itemText = (item: ListEntry) =>
    item.remindAt === undefined
      ? item.text
      : `${item.text}\n${formatDate.eventDay(item.remindAt)} · ${formatDate.time(item.remindAt)}${item.repeat ? ` · ${repeatLabel(item.repeat, true)}` : ""}`;

  const copySelected = () => {
    copyText(selectedItems.map(itemText).join("\n"))
      .then(clearSelection)
      .catch(showError(t.list.copyFailed));
  };

  const shareSelected = () => {
    const [first] = selectedItems;
    const share = first?.attachment
      ? shareAttachment(first.attachment)
      : shareText(selectedItems.map(itemText).join("\n"));
    setSharing(true);
    share
      .then(clearSelection)
      .catch(
        showError(downloading ? t.media.downloadFailed : t.list.shareFailed),
      )
      .finally(() => setSharing(false));
  };

  const onAttach = (choice: AttachChoice) => {
    if (choice === "event") {
      setEventOpen(true);
      return;
    }
    if (!requireVerified()) return;
    const pick =
      choice === "camera"
        ? pickFromCamera()
        : choice === "gallery"
          ? pickFromGallery()
          : pickDocuments(choice === "audio" ? "audio" : undefined);
    pick
      .then((files) => {
        if (files.length > 0) sendAttachments(ensureList(), files);
      })
      .catch(showError(t.list.attachFailed));
  };

  const sendItem = () => {
    const text = input.trim();
    if (!text) return;

    if (editingText) {
      if (text !== editingText.text) {
        const isLast = items.at(-1)?.id === editingText.id;
        if (id) editItemText(id, editingText, text, isLast ? text : undefined);
      }
      cancelEdit();
      return;
    }
    addItem(ensureList(text), text);
    setInput("");
    // Show what was just added, even if the user had scrolled up.
    listRef.current?.scrollToOffset({ offset: 0, animated: true });
  };

  return (
    <View
      style={[
        styles.container,
        { backgroundColor: appPage ? colors.background : chat.wallpaper },
      ]}
    >
      {chat.wallpaperImage && !appPage && (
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
          // The Create list page's own header looks like the Lists page's:
          // the page color, no bar or line. Selecting and searching keep it.
          appPage && !selecting && !searching
            ? [styles.plainHeader, { backgroundColor: colors.background }]
            : {
                backgroundColor: colors.header,
                borderBottomColor: colors.divider,
              },
        ]}
      >
        {selecting ? (
          <View style={styles.headerRow}>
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
            {textOnly && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t.list.copyText}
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
                accessibilityLabel={
                  downloading ? t.media.download : t.media.share
                }
                accessibilityState={{ busy: sharing }}
                disabled={sharing}
                hitSlop={6}
                onPress={shareSelected}
                style={styles.iconButton}
              >
                {sharing ? (
                  <ActivityIndicator color={colors.headerText} />
                ) : (
                  <Icon
                    name={downloading ? "download" : "share"}
                    color={colors.headerIcon}
                  />
                )}
              </Pressable>
            )}
            {editable && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={
                  editable.remindAt !== undefined
                    ? t.list.editEvent
                    : t.list.editItem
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
              accessibilityLabel={t.list.deleteSelected(selected.size)}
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
              accessibilityLabel={t.list.closeSearch}
              hitSlop={12}
              onPress={closeSearch}
              style={styles.backButton}
            >
              <Icon name="back" color={colors.headerIcon} />
            </Pressable>
            <TextInput
              accessibilityLabel={t.list.searchList}
              placeholder={t.list.searchPlaceholder}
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
                accessibilityLabel={t.home.clearSearch}
                hitSlop={12}
                onPress={() => setSearch("")}
                style={styles.iconButton}
              >
                <Icon name="close" color={colors.icon} />
              </Pressable>
            )}
          </View>
        ) : creating && !wide ? (
          // The app's own header, as on the Lists page: this is a main page.
          <View style={styles.appBar}>
            <View style={styles.appTitleBox}>
              <Text style={[styles.appTitle, { color: colors.accent }]}>
                {t.common.appName}
              </Text>
              {list && (
                <Pressable
                  accessibilityRole="button"
                  accessibilityHint={t.home.editList}
                  onLongPress={editList}
                >
                  <Text
                    numberOfLines={1}
                    style={[styles.appSubtitle, { color: colors.subText }]}
                  >
                    {list.icon} {list.name}
                  </Text>
                </Pressable>
              )}
            </View>
            {id && (
              <>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t.home.search}
                  hitSlop={6}
                  onPress={() => setSearching(true)}
                  style={styles.iconButton}
                >
                  <Icon name="search" color={colors.headerIcon} />
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t.create.startNew}
                  hitSlop={6}
                  onPress={startOver}
                  style={styles.iconButton}
                >
                  <Icon name="newList" color={colors.headerIcon} />
                </Pressable>
              </>
            )}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t.home.calendar}
              hitSlop={6}
              onPress={() => router.push("/calendar")}
              style={styles.iconButton}
            >
              <Icon name="calendar" color={colors.headerIcon} />
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t.settings.title}
              hitSlop={6}
              // settings/index.tsx is served at /settings, but this Expo Router
              // version types it only as "/settings/index".
              onPress={() => router.push("/settings" as Href)}
              style={styles.iconButton}
            >
              <Icon name="settings" color={colors.headerIcon} />
            </Pressable>
          </View>
        ) : (
          <View style={[styles.headerRow, wide && styles.headerRowWide]}>
            {!wide && !creating && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t.common.back}
                hitSlop={12}
                onPress={() => router.back()}
                style={styles.backButton}
              >
                <Icon name="back" color={colors.headerIcon} />
              </Pressable>
            )}
            <Pressable
              accessibilityRole="button"
              accessibilityHint={t.home.editList}
              onLongPress={editList}
              style={styles.headerInfo}
            >
              <View
                style={[
                  styles.avatar,
                  {
                    backgroundColor: list
                      ? iconBackground(list.iconBackground)
                      : colors.inputBar,
                  },
                ]}
              >
                <Text style={styles.avatarIcon}>{list?.icon ?? "📝"}</Text>
              </View>
              <View style={styles.headerText}>
                <Text
                  numberOfLines={1}
                  style={[styles.headerTitle, { color: colors.headerText }]}
                >
                  {list?.name ?? (creating ? t.home.newList : "")}
                </Text>
              </View>
            </Pressable>
            {id && (
              <>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t.list.mediaLabel}
                  hitSlop={6}
                  onPress={openMedia}
                  style={styles.iconButton}
                >
                  <Icon name="media" color={colors.headerIcon} />
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t.home.search}
                  hitSlop={6}
                  onPress={() => setSearching(true)}
                  style={styles.iconButton}
                >
                  <Icon name="search" color={colors.headerIcon} />
                </Pressable>
              </>
            )}
            {creating && id && (
              // Like an AI app's "new chat": done with this list, start another.
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t.create.startNew}
                hitSlop={6}
                onPress={startOver}
                style={styles.iconButton}
              >
                <Icon name="newList" color={colors.headerIcon} />
              </Pressable>
            )}
          </View>
        )}
      </SafeAreaView>

      <KeyboardAvoidingView style={styles.flex} behavior="padding">
        <FlatList
          ref={listRef}
          inverted
          data={newestFirst}
          keyExtractor={(row) => row.key}
          extraData={selected}
          style={styles.flex}
          contentContainerStyle={styles.messages}
          keyboardShouldPersistTaps="handled"
          // Near the top (the end of an inverted list): load older items.
          onEndReached={hasMore ? loadMore : undefined}
          onEndReachedThreshold={0.5}
          // New items keep the reader's place unless they're at the bottom.
          maintainVisibleContentPosition={{
            minIndexForVisible: 0,
            autoscrollToTopThreshold: 80,
          }}
          ListFooterComponent={
            loadingMore ? (
              <ActivityIndicator
                color={colors.accent}
                style={styles.loadingMore}
              />
            ) : undefined
          }
          ListEmptyComponent={
            // No list yet on the Create list page: nothing is loading.
            (loading && id) || (searching && !query) ? undefined : (
              <View style={styles.emptyWrap}>
                <Text
                  style={[styles.pill, styles.hint, { color: colors.subText }]}
                >
                  {query
                    ? t.list.noMatch(search.trim())
                    : creating && !id
                      ? t.create.empty
                      : t.list.empty}
                </Text>
              </View>
            )
          }
          renderItem={({ item: row }) => {
            if (row.type === "date") {
              return (
                <View style={styles.dateRow} accessibilityRole="header">
                  <Text style={[styles.pill, { color: colors.subText }]}>
                    {row.label}
                  </Text>
                </View>
              );
            }

            if (row.type === "upload") {
              const { upload } = row;
              return (
                <View style={[styles.itemRow, wide && styles.itemRowWide]}>
                  <View
                    style={[
                      styles.bubble,
                      wide && styles.bubbleWide,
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
                        {upload.file.voice
                          ? t.list.voiceMessage
                          : upload.file.name}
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
                          accessibilityLabel={t.list.retryUpload}
                          hitSlop={8}
                          onPress={() => {
                            if (requireVerified()) retry(upload.id);
                          }}
                        >
                          <Icon name="retry" size={22} color={colors.accent} />
                        </Pressable>
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={t.list.cancelUpload}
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
                // The web renders "button" as <button>, which can't hold the
                // bubble's own buttons (event card, attachments): a checkbox
                // there, checked when selected.
                accessibilityRole={
                  !selecting
                    ? undefined
                    : Platform.OS === "web"
                      ? "checkbox"
                      : "button"
                }
                accessibilityState={
                  !selecting
                    ? undefined
                    : Platform.OS === "web"
                      ? { checked: isSelected }
                      : { selected: isSelected }
                }
                accessibilityHint={selecting ? t.list.selectHint : undefined}
                onPress={() => onPressItem(item)}
                onLongPress={() => toggleSelected(item.id)}
                delayLongPress={300}
                style={[
                  styles.itemRow,
                  wide && styles.itemRowWide,
                  isSelected && { backgroundColor: colors.selectedRow },
                ]}
              >
                {({ pressed }) => (
                  <View
                    style={[
                      styles.bubble,
                      wide && styles.bubbleWide,
                      item.link && styles.bubbleWithLink,
                      item.link && wide && styles.bubbleWithLinkWide,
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
                        accessibilityLabel={t.list.addToCalendar}
                        disabled={selecting}
                        onPress={() =>
                          addToPhoneCalendar({
                            title: item.text,
                            start: new Date(eventAt),
                          }).catch(showError(t.list.calendarFailed))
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
                              ? ` · ${repeatLabel(item.repeat, true)}`
                              : ""}
                          </Text>
                          <Text
                            style={[
                              styles.eventHint,
                              { color: colors.subText },
                            ]}
                          >
                            {reminding
                              ? `${t.list.reminder(
                                  lowerFirst(
                                    offsetSentence(item.remindBefore ?? 0),
                                  ),
                                )} · `
                              : ""}
                            {t.list.tapToAdd}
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
                        linkColor={chat.link}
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
                    </View>
                  </View>
                )}
              </Pressable>
            );
          }}
        />

        <SafeAreaView
          // In the Create list tab the bottom bar keeps clear of the edge.
          edges={creating ? [] : ["bottom"]}
          style={{
            backgroundColor: appPage ? colors.background : colors.inputBar,
          }}
        >
          {searching ? null : recording ? (
            <VoiceRecorderBar
              onSend={(file) => {
                setRecording(false);
                sendAttachments(ensureList(), [file]);
              }}
              onCancel={() => setRecording(false)}
              onError={(message) => {
                setRecording(false);
                Alert.alert(t.list.voiceNote, message);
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
                      {t.list.editItem}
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
                    accessibilityLabel={t.list.cancelEditing}
                    hitSlop={10}
                    onPress={cancelEdit}
                  >
                    <Icon name="close" size={22} color={colors.icon} />
                  </Pressable>
                </View>
              )}
              <View style={[styles.inputBar, wide && styles.inputBarWide]}>
                <View
                  style={[styles.inputPill, { backgroundColor: colors.input }]}
                >
                  <TextInput
                    ref={inputRef}
                    accessibilityLabel={
                      editingText ? t.list.editItem : t.list.addItemPlaceholder
                    }
                    placeholder={
                      editingText ? t.list.editItem : t.list.addItemPlaceholder
                    }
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
                      ref={attachButton}
                      accessibilityRole="button"
                      accessibilityLabel={t.list.attach}
                      hitSlop={6}
                      onPress={openAttach}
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
                      accessibilityLabel={t.list.createEvent}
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
                      ? t.common.save
                      : canSend
                        ? t.list.addItem
                        : t.list.recordVoice
                  }
                  accessibilityState={{ disabled: !!editingText && !canSend }}
                  disabled={!!editingText && !canSend}
                  onPress={
                    canSend || editingText
                      ? sendItem
                      : () => {
                          if (requireVerified()) setRecording(true);
                        }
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
        anchor={attachAnchor}
        onSelect={onAttach}
        onClose={() => setAttachOpen(false)}
      />
      <EventDialog
        visible={eventOpen}
        onCreate={(event) => createEvent(ensureList(event.title), event)}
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
          id && editing.item && saveEvent(id, editing.item.id, event)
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
            ? t.list.deleteOne
            : t.list.deleteMany(deleteConfirm.ids.length)
        }
        message={deleteConfirm.withFiles ? t.list.deleteFilesToo : undefined}
        confirmLabel={t.common.delete}
        danger
        onConfirm={deleteSelected}
        onClose={() =>
          setDeleteConfirm((current) => ({ ...current, open: false }))
        }
      />
      {eventDialogs}
      {list && (
        <ListCreator
          visible={editingList}
          list={list}
          initialGroup={list.category}
          onClose={() => setEditingList(false)}
          onCreated={() => {}}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  flex: { flex: 1 },
  header: {
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  plainHeader: { borderBottomWidth: 0 },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    height: 60,
    paddingHorizontal: 8,
  },
  headerRowWide: { paddingLeft: 16 },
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
  messages: {
    paddingVertical: 12,
    flexGrow: 1,
  },
  loadingMore: { paddingVertical: 12 },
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
  hint: { maxWidth: 420, textAlign: "center" },
  itemRow: {
    // Full-width row so the selection highlight spans the screen.
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  // Wide web layout: room on both sides, like WhatsApp Web's chat pane.
  itemRowWide: { paddingHorizontal: "6%" },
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
  // Wide windows: bubbles stay readable instead of spanning the pane.
  bubbleWide: { maxWidth: "65%" },
  bubbleWithLink: {
    // Give the preview card room, like WhatsApp.
    width: "82%",
    paddingTop: 4,
    paddingHorizontal: 4,
  },
  // A card-sized preview, however wide the window is.
  bubbleWithLinkWide: { width: 480 },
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
  bubbleMeta: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-end",
    marginTop: 2,
  },
  time: { fontSize: 11 },
  pressed: { opacity: 0.7 },
  emptyWrap: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    // Longer hints (the Create list page's) wrap clear of the edges.
    paddingHorizontal: 32,
  },
  inputBar: {
    flexDirection: "row",
    alignItems: "flex-end",
    paddingHorizontal: 6,
    paddingVertical: 6,
  },
  inputBarWide: { paddingHorizontal: 16, paddingVertical: 10 },
  // The Create list page's card shape while it rests inset.
  appBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingLeft: 16,
    paddingRight: 8,
    minHeight: 56,
    paddingTop: 4,
    paddingBottom: 6,
  },
  appTitleBox: { flex: 1, minWidth: 0 },
  appTitle: {
    fontSize: 29,
    lineHeight: 36,
    fontWeight: "900",
    letterSpacing: -0.5,
  },
  appSubtitle: { fontSize: 14, marginTop: -2 },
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
