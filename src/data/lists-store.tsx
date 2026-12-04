import {
  collection,
  doc,
  getDoc,
  getDocs,
  increment,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  writeBatch,
  type DocumentData,
  type QueryDocumentSnapshot,
  type Timestamp,
} from "firebase/firestore";
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { Alert } from "react-native";

import {
  initialGroups,
  type ListEntry,
  type TodoList,
} from "@/data/todo-lists";
import { useAuth } from "@/lib/auth-provider";
import { db } from "@/lib/firebase";
import { auth } from "@/lib/firebase-auth";
import { fetchLinkPreview, firstUrl } from "@/lib/links";

export const ALL_GROUP = "All";

export type NewList = {
  name: string;
  icon: string;
  iconBackground: string;
  group: string;
};

type Group = { id: string; name: string };

type ListsStore = {
  /** False until the first snapshot of lists and groups has arrived. */
  ready: boolean;
  lists: TodoList[];
  groups: string[];
  /** Returns an error message if the name can't be used, otherwise null. */
  validateGroupName: (name: string, currentName?: string) => string | null;
  saveGroup: (name: string, listIds: string[], currentName?: string) => void;
  deleteGroup: (name: string) => void;
  /** Adds a new list and returns its id right away (works offline). */
  createList: (input: NewList) => string;
  addItem: (listId: string, text: string) => void;
  toggleItem: (listId: string, item: ListEntry) => void;
  /**
   * Deletes the given items. `newPreview` is the text of the latest item
   * left in the list ("" if none), shown on the home screen.
   */
  /** Fetches and saves the link preview for an item, if it needs one. */
  ensureLinkPreview: (listId: string, item: ListEntry) => void;
  /** Deletes lists together with all of their items. */
  deleteLists: (listIds: string[]) => void;
  deleteItems: (listId: string, items: ListEntry[], newPreview: string) => void;
};

const ListsContext = createContext<ListsStore | null>(null);

// ---- Firestore paths -------------------------------------------------------

const userDoc = (uid: string) => doc(db, "users", uid);
const groupsCol = (uid: string) => collection(db, "users", uid, "groups");
const listsCol = (uid: string) => collection(db, "users", uid, "lists");
const itemsCol = (uid: string, listId: string) =>
  collection(db, "users", uid, "lists", listId, "items");

// ---- Helpers ---------------------------------------------------------------

function reportError(action: string) {
  return (error: unknown) => {
    // Listeners still open while signing out are rejected; that is expected.
    if (!auth.currentUser) return;
    console.warn(`Failed to ${action}`, error);
    Alert.alert(
      "Something went wrong",
      `Couldn't ${action}. Please try again.`,
    );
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
    preview: data.preview || "No items yet",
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
  batch.set(userDoc(uid), { createdAt: serverTimestamp() });
  initialGroups.forEach((name, index) => {
    batch.set(doc(groupsCol(uid)), {
      name,
      order: index,
      createdAt: serverTimestamp(),
    });
  });
  await batch.commit();
}

// ---- Provider --------------------------------------------------------------

export function ListsProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const uid = user?.uid ?? null;

  const [lists, setLists] = useState<TodoList[]>([]);
  const [groupDocs, setGroupDocs] = useState<Group[]>([]);
  const [loaded, setLoaded] = useState({ lists: false, groups: false });

  // The provider is keyed by uid in the root layout, so state starts fresh
  // for every account.
  useEffect(() => {
    if (!uid) return;

    seedNewUser(uid).catch(reportError("set up your account"));

    const unsubscribeGroups = onSnapshot(
      query(groupsCol(uid), orderBy("order")),
      (snap) => {
        setGroupDocs(
          snap.docs.map((d) => ({ id: d.id, name: d.data().name as string })),
        );
        setLoaded((current) => ({ ...current, groups: true }));
      },
      reportError("load your groups"),
    );

    const unsubscribeLists = onSnapshot(
      query(listsCol(uid), orderBy("updatedAt", "desc")),
      (snap) => {
        setLists(snap.docs.map(toList));
        setLoaded((current) => ({ ...current, lists: true }));
      },
      reportError("load your lists"),
    );

    return () => {
      unsubscribeGroups();
      unsubscribeLists();
    };
  }, [uid]);

  const store = useMemo<ListsStore>(() => {
    const groups = groupDocs.map((g) => g.name);

    const requireUid = () => {
      if (!uid) throw new Error("Not signed in");
      return uid;
    };

    const validateGroupName = (name: string, currentName?: string) => {
      const trimmed = name.trim();
      if (!trimmed) return "Enter a group name.";
      const lower = trimmed.toLowerCase();
      if (lower === ALL_GROUP.toLowerCase()) {
        return `"${ALL_GROUP}" is reserved.`;
      }
      const taken = groups.some(
        (group) => group !== currentName && group.toLowerCase() === lower,
      );
      return taken ? "A group with this name already exists." : null;
    };

    const saveGroup = (
      name: string,
      listIds: string[],
      currentName?: string,
    ) => {
      const owner = requireUid();
      const newName = name.trim();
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

      batch.commit().catch(reportError("save the group"));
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
      batch.commit().catch(reportError("delete the group"));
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
      batch.commit().catch(reportError("create the list"));
      return ref.id;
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
      batch.commit().catch(reportError("add the item"));
    };

    const toggleItem = (listId: string, item: ListEntry) => {
      const owner = requireUid();
      const batch = writeBatch(db);
      batch.update(doc(itemsCol(owner, listId), item.id), { done: !item.done });
      batch.update(doc(listsCol(owner), listId), {
        completedTasks: increment(item.done ? -1 : 1),
        updatedAt: serverTimestamp(),
      });
      batch.commit().catch(reportError("update the item"));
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
        // Remove the list first so it disappears from the screen right away.
        const listBatch = writeBatch(db);
        listBatch.delete(doc(listsCol(owner), listId));
        const listDeleted = listBatch.commit();

        // Firestore does not delete subcollections with their parent, so
        // remove the items too, at most 450 writes per batch.
        const items = await getDocs(itemsCol(owner, listId));
        const refs = items.docs.map((d) => d.ref);
        const itemBatches: Promise<void>[] = [];
        for (let i = 0; i < refs.length; i += 450) {
          const batch = writeBatch(db);
          refs.slice(i, i + 450).forEach((ref) => batch.delete(ref));
          itemBatches.push(batch.commit());
        }
        await Promise.all([listDeleted, ...itemBatches]);
      };

      Promise.all(listIds.map(deleteOne)).catch(
        reportError(
          listIds.length === 1 ? "delete the list" : "delete the lists",
        ),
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

      // A Firestore batch holds at most 500 writes; keep room for the list update.
      const chunks: ListEntry[][] = [];
      for (let i = 0; i < items.length; i += 450) {
        chunks.push(items.slice(i, i + 450));
      }

      chunks.forEach((chunk, index) => {
        const batch = writeBatch(db);
        for (const item of chunk) {
          batch.delete(doc(itemsCol(owner, listId), item.id));
        }
        if (index === 0) {
          batch.update(doc(listsCol(owner), listId), {
            preview: newPreview,
            totalTasks: increment(-items.length),
            completedTasks: increment(-doneCount),
          });
        }
        batch.commit().catch(reportError("delete the items"));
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
      addItem,
      toggleItem,
      deleteItems,
      deleteLists,
      ensureLinkPreview,
    };
  }, [uid, lists, groupDocs, loaded]);

  return (
    <ListsContext.Provider value={store}>{children}</ListsContext.Provider>
  );
}

export function useLists() {
  const store = useContext(ListsContext);
  if (!store) throw new Error("useLists must be used inside <ListsProvider>");
  return store;
}

/** Live items of one list, oldest first, like messages in a chat. */
export function useListItems(listId: string | undefined) {
  const { user } = useAuth();
  const uid = user?.uid;
  const [state, setState] = useState<{ items: ListEntry[]; loading: boolean }>({
    items: [],
    loading: true,
  });

  useEffect(() => {
    if (!uid || !listId) return;

    return onSnapshot(
      query(itemsCol(uid, listId), orderBy("createdAt")),
      (snap) =>
        setState({
          loading: false,
          items: snap.docs.map((d) => {
            const data = d.data(SNAPSHOT);
            const createdAt = toDate(data.createdAt);
            return {
              id: d.id,
              text: data.text ?? "",
              done: !!data.done,
              createdAt: createdAt.getTime(),
              link: data.link ?? undefined,
            };
          }),
        }),
      reportError("load the items"),
    );
  }, [uid, listId]);

  return state;
}
