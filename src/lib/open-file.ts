import { Directory, File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";
import { useEffect, useRef, useState } from "react";

import type { Attachment } from "@/data/todo-lists";
import { MediaStorage } from "@/modules/media-storage/src";

/**
 * Every file in a list is kept on the phone once it has been sent, opened or
 * played, and from then on it is shown, played and opened from there.
 *
 * On Android they are saved like WhatsApp's, one folder per kind, where the
 * gallery, file managers and computers over USB can find them:
 *   Android/media/<app>/Quick List/Media/Quick List Images/<name>
 *   ... Quick List Video, Quick List Audio, Quick List Voice Notes,
 *   Quick List Documents
 * On iPhone (and Android builds without the MediaStorage module) they stay
 * in the app's own storage, as WhatsApp's do on iPhone.
 */

/** Opens a document in another app, saving it to the phone first. */
export async function openAttachment(attachment: Attachment) {
  await saveToDevice(attachment);
  if (MediaStorage) {
    const path = sharedPath(attachment)!;
    const mimeType = attachment.mimeType || "application/octet-stream";
    if (await MediaStorage.open(path, mimeType)) return;
  } else {
    try {
      await appStorageCopy(attachment).file.preview({
        mimeType: attachment.mimeType || undefined,
        title: attachment.name,
      });
      return;
    } catch (error) {
      console.warn("Couldn't preview the file", error);
    }
  }
  // No app on the phone opens this kind of file: offer the share sheet.
  await shareFile(attachment);
}

/** The saved copy's file:// URI, or null if the phone has none yet. */
export function deviceUri(attachment: Attachment): string | null {
  try {
    if (MediaStorage) {
      const path = sharedPath(attachment);
      const root = path && MediaStorage.rootPath();
      if (!root) return null;
      const encoded = `${root}/${path}`
        .split("/")
        .map(encodeURIComponent)
        .join("/");
      return `file://${encoded}`;
    }
    const { file } = appStorageCopy(attachment);
    return file.exists && isCopyOf(file.size, attachment) ? file.uri : null;
  } catch {
    return null;
  }
}

/**
 * The address to show or play a file from: the saved copy if there is one,
 * otherwise the file on the server. Updates when the copy has been saved.
 */
export function useDeviceUri(attachment: Attachment) {
  const [uri, setUri] = useState(() => deviceUri(attachment) ?? attachment.url);
  // The latest attachment, without re-subscribing each time the list's data
  // arrives as new objects.
  const latest = useRef(attachment);
  useEffect(() => {
    latest.current = attachment;
  });
  const { url, path } = attachment;
  useEffect(() => {
    const update = () =>
      setUri(deviceUri(latest.current) ?? latest.current.url);
    update();
    listeners.add(update);
    return () => {
      listeners.delete(update);
    };
  }, [url, path]);
  return uri;
}

/** Phones keep files; the web doesn't (open-file.web.ts). */
export const savesFiles = true;

type SaveOptions = {
  /** A local file with the same bytes (one just sent), copied instead. */
  sourceUri?: string;
  /** Bytes downloaded so far and in all (from the server, or the file's size). */
  onProgress?: (written: number, total: number) => void;
  /** Cancels the download, for example when its screen closes. */
  signal?: AbortSignal;
};

/**
 * Saves a file to the phone (unless it's there already) and returns the
 * copy's file:// URI, reporting progress, like WhatsApp before a video plays.
 */
export async function downloadToDevice(
  attachment: Attachment,
  options: Omit<SaveOptions, "sourceUri"> = {},
) {
  await saveToDevice(attachment, options);
  const uri = deviceUri(attachment);
  if (!uri) throw new Error("The saved file is missing.");
  return uri;
}

/** Saves a file to the phone in the background; failures are only logged. */
export function keepOnDevice(attachment: Attachment, sourceUri?: string) {
  saveToDevice(attachment, { sourceUri }).catch((error) =>
    console.warn("Couldn't save the file to the phone", error),
  );
}

/** Removes the phone's copy of a file, if it has one. */
export function removeDownloadedCopy(attachment: Attachment) {
  try {
    if (MediaStorage) {
      const path = sharedPath(attachment);
      if (path) MediaStorage.delete(path);
    } else {
      const { copyFolder } = appStorageCopy(attachment);
      if (copyFolder.exists) copyFolder.delete();
    }
  } catch (error) {
    console.warn("Couldn't remove the downloaded file", error);
  }
  notify();
}

// ---- Saving ----------------------------------------------------------------

const listeners = new Set<() => void>();
const notify = () => listeners.forEach((listener) => listener());

/** Saves in progress, by stored key, so one file is never fetched twice. */
const saving = new Map<string, Promise<void>>();

/**
 * Makes sure the phone has a copy. A save already under way is joined (its
 * progress and cancelling stay with whoever started it).
 */
async function saveToDevice(attachment: Attachment, options: SaveOptions = {}) {
  if (deviceUri(attachment)) return;
  const key = attachment.path || attachment.url;
  let pending = saving.get(key);
  if (!pending) {
    pending = (
      MediaStorage
        ? saveToSharedFolder(attachment, options)
        : saveToAppStorage(attachment, options)
    ).finally(() => saving.delete(key));
    saving.set(key, pending);
  }
  await pending;
  notify();
}

/** Downloads `url` into `file`, with progress and cancelling. */
async function download(
  url: string,
  file: File,
  { onProgress, signal }: SaveOptions,
  size?: number,
) {
  const task = File.createDownloadTask(url, file, {
    signal,
    onProgress: onProgress
      ? ({ bytesWritten, totalBytes }) =>
          onProgress(bytesWritten, totalBytes > 0 ? totalBytes : (size ?? 0))
      : undefined,
  });
  const result = await task.downloadAsync();
  if (!result) throw new Error("The download was paused.");
  return result;
}

/** Only characters that file systems refuse are replaced. */
function safeName(name: string) {
  return name.replace(/[\\/:*?"<>|\u0000-\u001f]+/g, "_").trim() || "file";
}

/**
 * A temporary file in the cache with the attachment's bytes: a copy of
 * `sourceUri` if given and still there, otherwise downloaded.
 */
async function fetchToCache(
  attachment: Attachment,
  { sourceUri, ...options }: SaveOptions = {},
) {
  const folder = new Directory(Paths.cache, "downloads");
  folder.create({ idempotent: true, intermediates: true });
  // Named after the stored key too, so two files with one name don't clash.
  const key = (attachment.path.split("/").pop() || "").replace(
    /[^\w.-]+/g,
    "_",
  );
  const file = new File(folder, `${key}-${safeName(attachment.name)}`);
  if (file.exists) file.delete();
  if (sourceUri) {
    try {
      await new File(sourceUri).copy(file);
      return file;
    } catch (error) {
      console.warn("Couldn't copy the sent file, downloading it", error);
      if (file.exists) file.delete();
    }
  }
  try {
    return await download(attachment.url, file, options, attachment.size);
  } catch (error) {
    if (file.exists) file.delete();
    throw error;
  }
}

async function shareFile(attachment: Attachment) {
  if (!(await Sharing.isAvailableAsync())) {
    throw new Error("No app can open this file.");
  }
  const uri = MediaStorage
    ? (await fetchToCache(attachment)).uri
    : appStorageCopy(attachment).file.uri;
  await Sharing.shareAsync(uri, {
    mimeType: attachment.mimeType,
    dialogTitle: attachment.name,
  });
}

/** A saved file of the wrong size isn't this one, or was cut off. */
function isCopyOf(size: number | null, attachment: Attachment) {
  return (
    size != null && size >= 0 && (!attachment.size || size === attachment.size)
  );
}

// ---- Android: the shared media folder --------------------------------------

/** WhatsApp's folder names, one per kind of file. */
function sharedFolder(attachment: Attachment) {
  const folder =
    attachment.kind === "image"
      ? "Quick List Images"
      : attachment.kind === "video"
        ? "Quick List Video"
        : attachment.kind === "audio"
          ? attachment.voice
            ? "Quick List Voice Notes"
            : "Quick List Audio"
          : "Quick List Documents";
  return `Quick List/Media/${folder}`;
}

/**
 * Where a file goes in its folder: its own name, like WhatsApp. If a
 * different file already has that name, the name gets a short id from the
 * file's stored key ("report (1a2b3c4d).pdf").
 */
function sharedCandidates(attachment: Attachment) {
  const folder = sharedFolder(attachment);
  const name = safeName(attachment.name);
  const dot = name.lastIndexOf(".");
  const [base, extension] =
    dot > 0 ? [name.slice(0, dot), name.slice(dot)] : [name, ""];
  const key = attachment.path.split("/").pop() ?? "";
  const id = key.replace(/[^\w]/g, "").slice(0, 8) || "copy";
  return [`${folder}/${name}`, `${folder}/${base} (${id})${extension}`];
}

/** The path of this file's saved copy, if it has one. */
function sharedPath(attachment: Attachment) {
  return sharedCandidates(attachment).find((path) =>
    isCopyOf(MediaStorage!.size(path), attachment),
  );
}

/**
 * Moves into the folder run one at a time, so two files with the same name
 * saved together can't both pick the free name and overwrite each other.
 */
let moving: Promise<unknown> = Promise.resolve();

async function saveToSharedFolder(
  attachment: Attachment,
  options: SaveOptions,
) {
  const storage = MediaStorage!;
  const download = await fetchToCache(attachment, options);
  const move = moving.then(async () => {
    // A free name: the plain one, unless another file already uses it.
    const [plain, withId] = sharedCandidates(attachment);
    const path = storage.size(plain) < 0 ? plain : withId;
    await storage.saveFrom(download.uri, path);
  });
  moving = move.catch(() => {});
  await move;
}

// ---- iPhone and builds without the module: the app's own storage -----------

/** Folder per file (its stored key, already unique), holding the file. */
function appStorageCopy(attachment: Attachment) {
  const key = attachment.path.split("/").pop() || attachment.name;
  const copyFolder = new Directory(
    Paths.document,
    "files",
    key.replace(/[^\w.-]+/g, "_"),
  );
  return {
    copyFolder,
    file: new File(copyFolder, safeName(attachment.name)),
  };
}

async function saveToAppStorage(
  attachment: Attachment,
  { sourceUri, ...options }: SaveOptions,
) {
  const { copyFolder, file } = appStorageCopy(attachment);
  if (file.exists) file.delete();
  copyFolder.create({ idempotent: true, intermediates: true });
  try {
    if (sourceUri) {
      try {
        await new File(sourceUri).copy(file);
        return;
      } catch (error) {
        console.warn("Couldn't copy the sent file, downloading it", error);
        if (file.exists) file.delete();
      }
    }
    await download(attachment.url, file, options, attachment.size);
  } catch (error) {
    // An interrupted download must not be taken for the whole file.
    if (file.exists) file.delete();
    throw error;
  }
}
