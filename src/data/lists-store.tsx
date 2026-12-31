import {
  collection,
  deleteField,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch,
  type DocumentData,
  type DocumentReference,
  type QueryDocumentSnapshot,
  type Timestamp,
} from "firebase/firestore";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import {
  initialGroups,
  type Attachment,
  type ListEntry,
  type TodoList,
} from "@/data/todo-lists";
import {
  cacheKeys,
  readCache,
  removeCache,
  writeCache,
} from "@/data/local-cache";
import { Alert } from "@/lib/alert";
import { useAuth } from "@/lib/auth-provider";
import { db } from "@/lib/firebase";
import { auth } from "@/lib/firebase-auth";
import {
  attachmentPreview,
  deleteAttachmentFile,
  EmailNotVerifiedError,
  uploadAttachment,
  type PickedFile,
} from "@/lib/attachments";
import { fetchLinkPreview, firstUrl } from "@/lib/links";
import { syncReminders, type Reminder } from "@/lib/reminders";
import { occurrences, type Repeat } from "@/lib/repeat";
import { groupLabel } from "@/lib/group-name";
import { keepOnDevice, removeDownloadedCopy } from "@/lib/open-file";
import { getStrings } from "@/lib/i18n";

export const ALL_GROUP = "All";

export type NewList = {
  name: string;
  icon: string;
  iconBackground: string;
  group: string;
};

type Group = { id: string; name: string };

/** What the home screen needs, saved on the device between launches. */
type HomeCache = { lists: TodoList[]; groups: Group[] };

type ListsStore = {
  /** False until the first snapshot of lists and groups has arrived. */
  ready: boolean;
  lists: TodoList[];
  groups: string[];
  /** Returns an error message if the name can't be used, otherwise null. */
  validateGroupName: (name: string, currentName?: string) => string | null;
  /** Returns the name the group is saved under. */
  saveGroup: (name: string, listIds: string[], currentName?: string) => string;
  deleteGroup: (name: string) => void;
  /** Adds a new list and returns its id right away (works offline). */
  createList: (input: NewList) => string;
  /** Changes a list's name, icon and group. */
  updateList: (listId: string, input: NewList) => void;
  addItem: (listId: string, text: string) => void;
  /** Uploads files and adds each as an item once uploaded (see useUploads). */
  sendAttachments: (listId: string, files: PickedFile[]) => void;
  /** Adds an event item at `remindAt` (ms), with a reminder if `remind`. */
  addEvent: (
    listId: string,
    title: string,
    remindAt: number,
    remind: boolean,
    /** Minutes before the event to remind (0 = at the event). */
    remindBefore: number,
    repeat?: Repeat,
  ) => void;
  /**
   * Changes a text item's text. Pass `preview` when it's the list's last
   * item, so the home screen shows the new text.
   */
  editItemText: (
    listId: string,
    item: ListEntry,
    text: string,
    preview?: string,
  ) => void;
  /** Changes an event's title, time or reminder. */
  updateEvent: (
    listId: string,
    itemId: string,
    changes: {
      title: string;
      at: number;
      remind: boolean;
      remindBefore: number;
      repeat?: Repeat;
    },
  ) => void;
  /** Re-schedules reminders on this device, e.g. after permission is given. */
  refreshReminders: () => void;
  /** Every event in every list, soonest first (for the calendar). */
  events: CalendarEvent[];
  toggleItem: (listId: string, item: ListEntry) => void;
  /** Fetches and saves the link preview for an item, if it needs one. */
  ensureLinkPreview: (listId: string, item: ListEntry) => void;
  /** Deletes lists together with all of their items and attachments. */
  deleteLists: (listIds: string[]) => void;
  /**
   * Deletes the given items. `newPreview` is the preview of the latest item
   * left in the list ("" if none), shown on the home screen.
   */
  deleteItems: (listId: string, items: ListEntry[], newPreview: string) => void;
};

/**
 * An event item, mirrored in users/{uid}/events/{itemId} so the calendar
 * and reminders can see events from every list without loading them all.
 */
export type CalendarEvent = {
  itemId: string;
  listId: string;
  title: string;
  /** When it happens, in ms. */
  at: number;
  done: boolean;
  /** False if the user turned the reminder off. */
  remind: boolean;
  /** Minutes before `at` that the reminder fires (0 = at the event). */
  remindBefore: number;
  /** How it repeats; `at` is then the first occurrence. */
  repeat?: Repeat;
};

/** A file being uploaded; it becomes an item when the upload finishes. */
export type Upload = {
  id: string;
  listId: string;
  file: PickedFile;
  /** 0 to 1. */
  progress: number;
  /** Set when the upload failed; the user can retry or dismiss it. */
  error?: string;
};

type UploadsStore = {
  uploads: Upload[];
  retry: (uploadId: string) => void;
  dismiss: (uploadId: string) => void;
};

const ListsContext = createContext<ListsStore | null>(null);
// Separate from ListsContext so progress updates don't re-render every screen.
const UploadsContext = createContext<UploadsStore>({
  uploads: [],
  retry: () => {},
  dismiss: () => {},
});

// ---- Firestore paths -------------------------------------------------------

const userDoc = (uid: string) => doc(db, "users", uid);
const groupsCol = (uid: string) => collection(db, "users", uid, "groups");
const listsCol = (uid: string) => collection(db, "users", uid, "lists");
const itemsCol = (uid: string, listId: string) =>
  collection(db, "users", uid, "lists", listId, "items");
const eventsCol = (uid: string) => collection(db, "users", uid, "events");
/** Before the events mirror, only active reminders were mirrored here. */
const legacyRemindersCol = (uid: string) =>
  collection(db, "users", uid, "reminders");
/** Bumped when the events mirror needs rebuilding from the items. */
const EVENTS_VERSION = 1;

/** Text shown for an item in the home screen's preview of its list. */
export function itemPreview(
  item: Pick<ListEntry, "text" | "attachment" | "remindAt">,
) {
  if (item.attachment) return attachmentPreview(item.attachment);
  if (item.remindAt) return `📅 ${item.text}`;
  return item.text;
}

/** The latest reminders seen, so they can be re-scheduled on demand. */
let latestReminders: Reminder[] = [];

/** Reminders this device should schedule: future, not done, not muted. */
function toReminders(events: CalendarEvent[]): Reminder[] {
  const now = Date.now();
  return (
    events
      .filter((e) => e.remind && !e.done)
      .flatMap((e) => {
        const before = e.remindBefore * 60_000;
        // Occurrences whose reminder is still ahead; a few per repeating event.
        return occurrences(e.at, e.repeat, now + before + 1, Infinity, 10).map(
          (at): Reminder => ({
            itemId: e.itemId,
            listId: e.listId,
            title: e.title,
            remindAt: at - before,
            minutesBefore: e.remindBefore,
            occurrence: at,
          }),
        );
      })
      .sort((a, b) => a.remindAt - b.remindAt)
      // iOS keeps at most 64 scheduled notifications per app. The rest are
      // scheduled later, each time the app opens and events sync.
      .slice(0, 60)
  );
}

// ---- Helpers ---------------------------------------------------------------

type FailedAction = keyof ReturnType<
  typeof getStrings
>["storeErrors"]["actions"];

function reportError(action: FailedAction) {
  return (error: unknown) => {
    // Listeners still open while signing out are rejected; that is expected.
    if (!auth.currentUser) return;
    console.warn(`Failed to ${action}`, error);
    const t = getStrings().storeErrors;
    Alert.alert(t.title, t.message(t.actions[action]));
  };
}

function toDate(value: unknown) {
  return (value as Timestamp | null | undefined)?.toDate?.() ?? new Date();
}

const SNAPSHOT = { serverTimestamps: "estimate" } as const;

/** Items whose preview is being fetched or already failed this session. */
const previewAttempts = new Set<string>();

function toList(snap: QueryDocumentSnapshot<DocumentData>): TodoList {
  const data = snap.data(SNAPSHOT);
  return {
    id: snap.id,
    name: data.name ?? "",
    category: data.group ?? "",
    icon: data.icon ?? "📝",
    iconBackground: data.iconBackground ?? "#E4F0FC",
    preview: data.preview ?? "",
    updatedAt: toDate(data.updatedAt).getTime(),
    completedTasks: data.completedTasks ?? 0,
    totalTasks: data.totalTasks ?? 0,
  };
}

/** Gives a brand-new account the default groups, once. */
async function seedNewUser(uid: string) {
  const snap = await getDoc(userDoc(uid));
  if (snap.exists()) return;

  const batch = writeBatch(db);
  batch.set(userDoc(uid), {
    createdAt: serverTimestamp(),
    eventsVersion: EVENTS_VERSION,
  });
  initialGroups.forEach((name, index) => {
    batch.set(doc(groupsCol(uid)), {
      name,
      order: index,
      createdAt: serverTimestamp(),
    });
  });
  await batch.commit();
}

/**
 * Builds the events mirror from the event items in every list, once per
 * account (older accounts only mirrored active reminders).
 */
async function migrateEvents(uid: string) {
  const user = await getDoc(userDoc(uid));
  if (!user.exists() || (user.data().eventsVersion ?? 0) >= EVENTS_VERSION) {
    return;
  }

  const writes: ((batch: ReturnType<typeof writeBatch>) => void)[] = [];
  const lists = await getDocs(listsCol(uid));
  for (const list of lists.docs) {
    const items = await getDocs(
      query(itemsCol(uid, list.id), where("remindAt", ">", 0)),
    );
    for (const item of items.docs) {
      const data = item.data();
      writes.push((batch) =>
        batch.set(doc(eventsCol(uid), item.id), {
          listId: list.id,
          title: data.text ?? "",
          at: data.remindAt,
          done: !!data.done,
          remind: !data.noReminder,
        }),
      );
    }
  }
  const legacy = await getDocs(legacyRemindersCol(uid));
  for (const reminder of legacy.docs) {
    writes.push((batch) => batch.delete(reminder.ref));
  }
  writes.push((batch) =>
    batch.set(userDoc(uid), { eventsVersion: EVENTS_VERSION }, { merge: true }),
  );

  // A Firestore batch holds at most 500 writes; the version is set last.
  for (let i = 0; i < writes.length; i += 450) {
    const batch = writeBatch(db);
    writes.slice(i, i + 450).forEach((write) => write(batch));
    await batch.commit();
  }
}

/**
 * Deletes everything stored for a user: every list with its items, the
 * groups and the user document (settings). Used when deleting the account.
 */
export async function deleteUserData(uid: string) {
  const refs: DocumentReference[] = [];
  const lists = await getDocs(listsCol(uid));
  for (const list of lists.docs) {
    const items = await getDocs(itemsCol(uid, list.id));
    refs.push(...items.docs.map((d) => d.ref), list.ref);
  }
  const groups = await getDocs(groupsCol(uid));
  const events = await getDocs(eventsCol(uid));
  const reminders = await getDocs(legacyRemindersCol(uid));
  // Feedback the user sent from Help & feedback (see lib/feedback.ts).
  const feedback = await getDocs(collection(db, "users", uid, "feedback"));
  refs.push(
    ...groups.docs.map((d) => d.ref),
    ...events.docs.map((d) => d.ref),
    ...reminders.docs.map((d) => d.ref),
    ...feedback.docs.map((d) => d.ref),
    userDoc(uid),
  );

  // A Firestore batch holds at most 500 writes.
  for (let i = 0; i < refs.length; i += 450) {
    const batch = writeBatch(db);
    refs.slice(i, i + 450).forEach((ref) => batch.delete(ref));
    await batch.commit();
  }
}

// ---- Provider --------------------------------------------------------------

export function ListsProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const uid = user?.uid ?? null;

  const [lists, setLists] = useState<TodoList[]>([]);
  const [groupDocs, setGroupDocs] = useState<Group[]>([]);
  const [loaded, setLoaded] = useState({ lists: false, groups: false });
  const [uploads, setUploads] = useState<Upload[]>([]);
  const [events, setEvents] = useState<CalendarEvent[]>([]);

  // The provider is keyed by uid in the root layout, so state starts fresh
  // for every account.
  useEffect(() => {
    if (!uid) return;

    seedNewUser(uid)
      .then(() => migrateEvents(uid))
      .catch(reportError("setUpAccount"));

    // Show the copy saved on this device right away, unless Firestore has
    // already answered by the time it's read.
    let live = false;
    readCache<HomeCache>(cacheKeys.home(uid)).then((cached) => {
      if (!cached || live) return;
      setLists(cached.lists);
      setGroupDocs(cached.groups);
      setLoaded({ lists: true, groups: true });
    });

    const unsubscribeGroups = onSnapshot(
      query(groupsCol(uid), orderBy("order")),
      (snap) => {
        live = true;
        setGroupDocs(
          snap.docs.map((d) => ({ id: d.id, name: d.data().name as string })),
        );
        setLoaded((current) => ({ ...current, groups: true }));
      },
      reportError("loadGroups"),
    );

    const unsubscribeLists = onSnapshot(
      query(listsCol(uid), orderBy("updatedAt", "desc")),
      (snap) => {
        live = true;
        setLists(snap.docs.map(toList));
        setLoaded((current) => ({ ...current, lists: true }));
      },
      reportError("loadLists"),
    );

    // Events sync through Firestore; each device schedules its own
    // notifications for the ones that should remind.
    const unsubscribeEvents = onSnapshot(
      query(eventsCol(uid), orderBy("at")),
      (snap) => {
        const next = snap.docs.map((d): CalendarEvent => ({
          itemId: d.id,
          listId: d.data().listId as string,
          title: d.data().title as string,
          at: d.data().at as number,
          done: !!d.data().done,
          remind: d.data().remind !== false,
          remindBefore: (d.data().remindBefore as number | undefined) ?? 0,
          repeat: (d.data().repeat as Repeat | undefined) ?? undefined,
        }));
        setEvents(next);
        latestReminders = toReminders(next);
        syncReminders(latestReminders).catch((error) =>
          console.warn("Failed to schedule reminders", error),
        );
      },
      (error) => console.warn("Failed to load events", error),
    );

    return () => {
      unsubscribeGroups();
      unsubscribeLists();
      unsubscribeEvents();
      // Scheduled notifications stay when the app closes, so reminders
      // still arrive; signOut() cancels them.
      latestReminders = [];
    };
  }, [uid]);

  // Keep the on-device copy up to date for the next launch.
  useEffect(() => {
    if (!uid || !loaded.lists || !loaded.groups) return;
    writeCache(cacheKeys.home(uid), {
      lists,
      groups: groupDocs,
    } satisfies HomeCache);
  }, [uid, lists, groupDocs, loaded]);

  const store = useMemo<ListsStore>(() => {
    const groups = groupDocs.map((g) => g.name);

    const requireUid = () => {
      if (!uid) throw new Error("Not signed in");
      return uid;
    };

    const validateGroupName = (name: string, currentName?: string) => {
      const trimmed = name.trim();
      const t = getStrings().home;
      if (!trimmed) return t.enterGroupName;
      const lower = trimmed.toLowerCase();
      if (lower === ALL_GROUP.toLowerCase()) {
        return t.reserved(ALL_GROUP);
      }
      // Keeping a group's own name is always fine.
      if (trimmed === currentName) return null;
      const taken = groups.some(
        (group) =>
          group !== currentName &&
          (group.toLowerCase() === lower ||
            groupLabel(group, getStrings()).toLowerCase() === lower),
      );
      return taken ? t.groupExists : null;
    };

    const saveGroup = (
      name: string,
      listIds: string[],
      currentName?: string,
    ) => {
      const owner = requireUid();
      // A default group left as shown (translated) keeps its saved name, so it
      // still follows the app's language.
      const newName =
        currentName && name.trim() === groupLabel(currentName, getStrings())
          ? currentName
          : name.trim();
      const selected = new Set(listIds);
      const batch = writeBatch(db);

      const existing = groupDocs.find((g) => g.name === currentName);
      if (existing) {
        batch.update(doc(groupsCol(owner), existing.id), { name: newName });
      } else {
        batch.set(doc(groupsCol(owner)), {
          name: newName,
          // Sorts after the defaults (0, 1, 2) and after older groups.
          order: Date.now(),
          createdAt: serverTimestamp(),
        });
      }

      for (const list of lists) {
        const ref = doc(listsCol(owner), list.id);
        if (selected.has(list.id)) {
          if (list.category !== newName) batch.update(ref, { group: newName });
        } else if (currentName && list.category === currentName) {
          // Lists that were taken out of this group no longer belong to any.
          batch.update(ref, { group: "" });
        }
      }

      batch.commit().catch(reportError("saveGroup"));
      return newName;
    };

    const deleteGroup = (name: string) => {
      const owner = requireUid();
      const group = groupDocs.find((g) => g.name === name);
      if (!group) return;

      const batch = writeBatch(db);
      batch.delete(doc(groupsCol(owner), group.id));
      for (const list of lists) {
        if (list.category === name) {
          batch.update(doc(listsCol(owner), list.id), { group: "" });
        }
      }
      batch.commit().catch(reportError("deleteGroup"));
    };

    const createList = ({ name, icon, iconBackground, group }: NewList) => {
      const owner = requireUid();
      const ref = doc(listsCol(owner));
      const batch = writeBatch(db);
      batch.set(ref, {
        name: name.trim(),
        icon,
        iconBackground,
        group,
        preview: "",
        completedTasks: 0,
        totalTasks: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.commit().catch(reportError("createList"));
      return ref.id;
    };

    // updatedAt stays as is: editing a list doesn't move it to the top.
    const updateList = (
      listId: string,
      { name, icon, iconBackground, group }: NewList,
    ) => {
      const owner = requireUid();
      updateDoc(doc(listsCol(owner), listId), {
        name: name.trim(),
        icon,
        iconBackground,
        group,
      }).catch(reportError("saveList"));
    };

    const addItem = (listId: string, text: string) => {
      const owner = requireUid();
      const batch = writeBatch(db);
      batch.set(doc(itemsCol(owner, listId)), {
        text,
        done: false,
        createdAt: serverTimestamp(),
      });
      batch.update(doc(listsCol(owner), listId), {
        preview: text,
        totalTasks: increment(1),
        updatedAt: serverTimestamp(),
      });
      batch.commit().catch(reportError("addItem"));
    };

    const sendAttachments = (listId: string, files: PickedFile[]) => {
      const owner = requireUid();
      for (const file of files) {
        startUpload(owner, {
          id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
          listId,
          file,
          progress: 0,
        });
      }
    };

    const addEvent = (
      listId: string,
      title: string,
      remindAt: number,
      remind: boolean,
      remindBefore: number,
      repeat?: Repeat,
    ) => {
      const owner = requireUid();
      const itemRef = doc(itemsCol(owner, listId));
      const batch = writeBatch(db);
      batch.set(itemRef, {
        text: title,
        done: false,
        remindAt,
        ...(remind ? {} : { noReminder: true }),
        ...(remind && remindBefore ? { remindBefore } : {}),
        ...(repeat ? { repeat } : {}),
        createdAt: serverTimestamp(),
      });
      batch.set(doc(eventsCol(owner), itemRef.id), {
        listId,
        title,
        at: remindAt,
        done: false,
        remind,
        remindBefore: remind ? remindBefore : 0,
        ...(repeat ? { repeat } : {}),
      });
      batch.update(doc(listsCol(owner), listId), {
        preview: itemPreview({ text: title, remindAt }),
        totalTasks: increment(1),
        updatedAt: serverTimestamp(),
      });
      batch.commit().catch(reportError("addEvent"));
    };

    const editItemText: ListsStore["editItemText"] = (
      listId,
      item,
      text,
      preview,
    ) => {
      const owner = requireUid();
      const batch = writeBatch(db);
      const linkChanged = item.link && item.link.url !== firstUrl(text);
      batch.update(doc(itemsCol(owner, listId), item.id), {
        text,
        // A different (or removed) link needs a new preview.
        ...(linkChanged ? { link: deleteField() } : {}),
      });
      previewAttempts.delete(item.id);
      if (preview !== undefined) {
        batch.update(doc(listsCol(owner), listId), {
          preview,
          updatedAt: serverTimestamp(),
        });
      }
      batch.commit().catch(reportError("editItem"));
    };

    const updateEvent: ListsStore["updateEvent"] = (
      listId,
      itemId,
      { title, at, remind, remindBefore, repeat },
    ) => {
      const owner = requireUid();
      const batch = writeBatch(db);
      batch.update(doc(itemsCol(owner, listId), itemId), {
        text: title,
        remindAt: at,
        noReminder: remind ? deleteField() : true,
        remindBefore: remind && remindBefore ? remindBefore : deleteField(),
        repeat: repeat ?? deleteField(),
      });
      // The events listener re-schedules this device's notifications.
      batch.set(
        doc(eventsCol(owner), itemId),
        {
          listId,
          title,
          at,
          remind,
          remindBefore: remind ? remindBefore : 0,
          repeat: repeat ?? deleteField(),
        },
        { merge: true },
      );
      batch.update(doc(listsCol(owner), listId), {
        updatedAt: serverTimestamp(),
      });
      batch.commit().catch(reportError("saveEvent"));
    };

    const refreshReminders = () => {
      syncReminders(latestReminders).catch((error) =>
        console.warn("Failed to schedule reminders", error),
      );
    };

    const toggleItem = (listId: string, item: ListEntry) => {
      const owner = requireUid();
      const batch = writeBatch(db);
      batch.update(doc(itemsCol(owner, listId), item.id), { done: !item.done });
      // Done events don't remind; undoing one brings a future reminder back.
      if (item.remindAt) {
        batch.set(
          doc(eventsCol(owner), item.id),
          {
            listId,
            title: item.text,
            at: item.remindAt,
            done: !item.done,
            remind: !item.noReminder,
          },
          { merge: true },
        );
      }
      batch.update(doc(listsCol(owner), listId), {
        completedTasks: increment(item.done ? -1 : 1),
        updatedAt: serverTimestamp(),
      });
      batch.commit().catch(reportError("updateItem"));
    };

    const ensureLinkPreview = (listId: string, item: ListEntry) => {
      const url = firstUrl(item.text);
      if (!url || item.link?.url === url || previewAttempts.has(item.id)) {
        return;
      }
      previewAttempts.add(item.id);
      const owner = requireUid();

      fetchLinkPreview(url)
        .then((link) =>
          updateDoc(doc(itemsCol(owner, listId), item.id), { link }),
        )
        // Offline or the site refused: no preview, the link still works.
        .catch((error) => console.warn("Link preview failed", url, error));
    };

    const deleteLists = (listIds: string[]) => {
      const owner = requireUid();

      const deleteOne = async (listId: string) => {
        removeCache(cacheKeys.items(owner, listId));
        // Remove the list first so it disappears from the screen right away.
        const listBatch = writeBatch(db);
        listBatch.delete(doc(listsCol(owner), listId));
        const listDeleted = listBatch.commit();

        // Firestore does not delete subcollections with their parent, so
        // remove the items too, at most 450 writes per batch.
        const [items, reminders] = await Promise.all([
          getDocs(itemsCol(owner, listId)),
          getDocs(query(eventsCol(owner), where("listId", "==", listId))),
        ]);
        deleteFilesOf(items.docs.map((d) => d.data().attachment));
        const refs = [
          ...items.docs.map((d) => d.ref),
          ...reminders.docs.map((d) => d.ref),
        ];
        const itemBatches: Promise<void>[] = [];
        for (let i = 0; i < refs.length; i += 450) {
          const batch = writeBatch(db);
          refs.slice(i, i + 450).forEach((ref) => batch.delete(ref));
          itemBatches.push(batch.commit());
        }
        await Promise.all([listDeleted, ...itemBatches]);
      };

      Promise.all(listIds.map(deleteOne)).catch(
        reportError(listIds.length === 1 ? "deleteList" : "deleteLists"),
      );
    };

    const deleteItems = (
      listId: string,
      items: ListEntry[],
      newPreview: string,
    ) => {
      if (items.length === 0) return;
      const owner = requireUid();
      const doneCount = items.filter((item) => item.done).length;

      deleteFilesOf(items.map((item) => item.attachment));

      // A Firestore batch holds at most 500 writes. Each item may also have a
      // reminder to delete, and the list is updated once.
      const chunks: ListEntry[][] = [];
      for (let i = 0; i < items.length; i += 200) {
        chunks.push(items.slice(i, i + 200));
      }

      chunks.forEach((chunk, index) => {
        const batch = writeBatch(db);
        for (const item of chunk) {
          batch.delete(doc(itemsCol(owner, listId), item.id));
          if (item.remindAt) batch.delete(doc(eventsCol(owner), item.id));
        }
        if (index === 0) {
          batch.update(doc(listsCol(owner), listId), {
            preview: newPreview,
            totalTasks: increment(-items.length),
            completedTasks: increment(-doneCount),
          });
        }
        batch.commit().catch(reportError("deleteItems"));
      });
    };

    return {
      ready: loaded.lists && loaded.groups,
      lists,
      groups,
      validateGroupName,
      saveGroup,
      deleteGroup,
      createList,
      updateList,
      addItem,
      sendAttachments,
      addEvent,
      editItemText,
      updateEvent,
      refreshReminders,
      events,
      toggleItem,
      deleteItems,
      deleteLists,
      ensureLinkPreview,
    };
  }, [uid, lists, groupDocs, loaded, events]);

  /** Uploads one file, then adds it to its list as an item. */
  function startUpload(owner: string, upload: Upload) {
    const patch = (changes: Partial<Upload>) =>
      setUploads((current) =>
        current.map((u) => (u.id === upload.id ? { ...u, ...changes } : u)),
      );
    setUploads((current) => [
      ...current.filter((u) => u.id !== upload.id),
      { ...upload, progress: 0, error: undefined },
    ]);

    uploadAttachment(upload.listId, upload.file, (progress) =>
      patch({ progress }),
    )
      .then((attachment) => {
        addAttachmentItem(owner, upload.listId, attachment);
        // Keep what was sent on the phone too, like WhatsApp's Sent folders.
        keepOnDevice(attachment, upload.file.uri);
        setUploads((current) => current.filter((u) => u.id !== upload.id));
      })
      .catch((error) => {
        console.warn("Upload failed", error);
        patch({
          error:
            error instanceof EmailNotVerifiedError ||
            (error instanceof Error && error.message.includes("100 MB"))
              ? error.message
              : getStrings().list.uploadFailed,
        });
      });
  }

  const uploadsStore = useMemo<UploadsStore>(
    () => ({
      uploads,
      retry: (uploadId) => {
        const upload = uploads.find((u) => u.id === uploadId);
        if (upload && uid) startUpload(uid, upload);
      },
      dismiss: (uploadId) =>
        setUploads((current) => current.filter((u) => u.id !== uploadId)),
    }),
    [uploads, uid],
  );

  return (
    <ListsContext.Provider value={store}>
      <UploadsContext.Provider value={uploadsStore}>
        {children}
      </UploadsContext.Provider>
    </ListsContext.Provider>
  );
}

function addAttachmentItem(
  owner: string,
  listId: string,
  attachment: Attachment,
) {
  const batch = writeBatch(db);
  batch.set(doc(itemsCol(owner, listId)), {
    text: "",
    done: false,
    attachment,
    createdAt: serverTimestamp(),
  });
  batch.update(doc(listsCol(owner), listId), {
    preview: attachmentPreview(attachment),
    totalTasks: increment(1),
    updatedAt: serverTimestamp(),
  });
  batch.commit().catch(reportError("addAttachment"));
}

/** Deletes the stored files of attachments, in the background. */
function deleteFilesOf(attachments: (Attachment | undefined)[]) {
  for (const attachment of attachments) {
    if (!attachment?.path) continue;
    removeDownloadedCopy(attachment);
    deleteAttachmentFile(attachment.path).catch((error) =>
      console.warn("Failed to delete attachment file", error),
    );
  }
}

/** Uploads in progress (or failed) for one list. */
export function useUploads(listId: string | undefined) {
  const { uploads, retry, dismiss } = useContext(UploadsContext);
  return {
    uploads: uploads.filter((u) => u.listId === listId),
    retry,
    dismiss,
  };
}

export function useLists() {
  const store = useContext(ListsContext);
  if (!store) throw new Error("useLists must be used inside <ListsProvider>");
  return store;
}

/** How many items a list loads at first, and how many more each time. */
export const ITEMS_PAGE = 40;

/**
 * Live items of one list, oldest first, like messages in a chat.
 *
 * With `paged`, only the newest ITEMS_PAGE items load; `loadMore` adds older
 * ones (call it when the user scrolls up). Without it, every item loads.
 */
export function useListItems(
  listId: string | undefined,
  { paged = false }: { paged?: boolean } = {},
) {
  const { user } = useAuth();
  const uid = user?.uid;
  const [state, setState] = useState<{
    listId?: string;
    items: ListEntry[];
    loading: boolean;
    hasMore: boolean;
  }>({ items: [], loading: true, hasMore: false });
  // How many of the newest items to load, per list.
  const [limitFor, setLimitFor] = useState({ listId, count: ITEMS_PAGE });
  const count = limitFor.listId === listId ? limitFor.count : ITEMS_PAGE;
  const max = paged ? count : null;

  useEffect(() => {
    if (!uid || !listId) return;
    const key = cacheKeys.items(uid, listId);

    // Show this list's items saved on the device while Firestore connects
    // (only on first open; loading more keeps what's already shown).
    let live = false;
    if (max === null || max === ITEMS_PAGE) {
      readCache<ListEntry[]>(key).then((cached) => {
        if (cached && !live) {
          setState({
            listId,
            items: max === null ? cached : cached.slice(-max),
            loading: false,
            hasMore: max !== null && cached.length >= max,
          });
        }
      });
    }

    // Newest first so `limit` keeps the latest ones; shown oldest first.
    const itemsQuery =
      max === null
        ? query(itemsCol(uid, listId), orderBy("createdAt", "desc"))
        : query(
            itemsCol(uid, listId),
            orderBy("createdAt", "desc"),
            limit(max),
          );

    return onSnapshot(
      itemsQuery,
      (snap) => {
        live = true;
        const items = snap.docs
          .map((d): ListEntry => {
            const data = d.data(SNAPSHOT);
            return {
              id: d.id,
              text: data.text ?? "",
              done: !!data.done,
              createdAt: toDate(data.createdAt).getTime(),
              link: data.link ?? undefined,
              attachment: data.attachment ?? undefined,
              remindAt: data.remindAt ?? undefined,
              noReminder: data.noReminder ?? undefined,
              remindBefore: data.remindBefore ?? undefined,
              repeat: data.repeat ?? undefined,
            };
          })
          .reverse();
        setState({
          listId,
          items,
          loading: false,
          hasMore: max !== null && snap.size >= max,
        });
        // The cache keeps what was loaded: the newest items at least.
        writeCache(key, items);
      },
      reportError("loadItems"),
    );
  }, [uid, listId, max]);

  const current = state.listId === listId;
  const loadMore = useCallback(() => {
    if (!current || !state.hasMore) return;
    setLimitFor({ listId, count: count + ITEMS_PAGE });
  }, [current, state.hasMore, listId, count]);

  return {
    items: current ? state.items : [],
    loading: !current || state.loading,
    hasMore: current && state.hasMore,
    // True while older items are on their way after loadMore.
    loadingMore:
      current && paged && state.hasMore && state.items.length < count,
    loadMore,
  };
}
