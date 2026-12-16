import * as DocumentPicker from "expo-document-picker";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import * as ImagePicker from "expo-image-picker";
import type { Attachment, AttachmentKind } from "@/data/todo-lists";
import { verifiedIdToken } from "@/lib/email-verification";
import { auth } from "@/lib/firebase-auth";
import { getStrings } from "@/lib/i18n";

/** A file chosen on this device, before it is uploaded. */
export type PickedFile = {
  kind: AttachmentKind;
  uri: string;
  name: string;
  size: number;
  mimeType: string;
  width?: number;
  height?: number;
  durationMs?: number;
  voice?: boolean;
};

/** Largest side of photos we upload; like WhatsApp, full-size photos shrink. */
const MAX_PHOTO_SIDE = 1600;
/** Same limit as the Worker (worker/src/index.ts). */
export const MAX_UPLOAD_BYTES = 100 * 1024 * 1024;

// ---- Picking ---------------------------------------------------------------

/** Takes a photo or records a video with the camera. */
export async function pickFromCamera(): Promise<PickedFile[]> {
  const permission = await ImagePicker.requestCameraPermissionsAsync();
  if (!permission.granted) {
    throw new Error(getStrings().permissions.camera);
  }
  const result = await ImagePicker.launchCameraAsync({
    mediaTypes: ["images", "videos"],
    quality: 1,
  });
  if (result.canceled) return [];
  return Promise.all(result.assets.map(fromPickerAsset));
}

/** Picks photos and videos from the gallery. */
export async function pickFromGallery(): Promise<PickedFile[]> {
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ["images", "videos"],
    allowsMultipleSelection: true,
    selectionLimit: 10,
    quality: 1,
  });
  if (result.canceled) return [];
  return Promise.all(result.assets.map(fromPickerAsset));
}

/** Picks up to `limit` photos (no videos) from the gallery. */
export async function pickPhotos(limit: number): Promise<PickedFile[]> {
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ["images"],
    allowsMultipleSelection: limit > 1,
    selectionLimit: limit,
    quality: 1,
  });
  if (result.canceled) return [];
  return Promise.all(result.assets.slice(0, limit).map(shrinkPhoto));
}

/** Picks any files (documents), or only audio files. */
export async function pickDocuments(only?: "audio"): Promise<PickedFile[]> {
  const result = await DocumentPicker.getDocumentAsync({
    type: only === "audio" ? "audio/*" : "*/*",
    multiple: true,
    copyToCacheDirectory: true,
  });
  if (result.canceled) return [];
  return result.assets.map((asset) => {
    const mimeType = asset.mimeType ?? "application/octet-stream";
    return {
      kind: mimeType.startsWith("audio/") ? "audio" : "file",
      uri: asset.uri,
      name: asset.name,
      size: asset.size ?? 0,
      mimeType,
    };
  });
}

async function fromPickerAsset(
  asset: ImagePicker.ImagePickerAsset,
): Promise<PickedFile> {
  if (asset.type === "video") {
    return {
      kind: "video",
      uri: asset.uri,
      name: asset.fileName ?? `video-${Date.now()}.mp4`,
      size: asset.fileSize ?? 0,
      mimeType: asset.mimeType ?? "video/mp4",
      width: asset.width || undefined,
      height: asset.height || undefined,
      durationMs: asset.duration ?? undefined,
    };
  }
  return shrinkPhoto(asset);
}

/** Resizes a photo to at most MAX_PHOTO_SIDE and re-encodes it as JPEG. */
async function shrinkPhoto(
  asset: ImagePicker.ImagePickerAsset,
): Promise<PickedFile> {
  const { width, height } = asset;
  const context = ImageManipulator.manipulate(asset.uri);
  if (Math.max(width, height) > MAX_PHOTO_SIDE) {
    context.resize(
      width >= height
        ? { width: MAX_PHOTO_SIDE, height: null }
        : { width: null, height: MAX_PHOTO_SIDE },
    );
  }
  const image = await context.renderAsync();
  const saved = await image.saveAsync({
    format: SaveFormat.JPEG,
    compress: 0.8,
  });
  return {
    kind: "image",
    uri: saved.uri,
    name: `photo-${Date.now()}.jpg`,
    size: 0, // Filled in from the blob when uploading.
    mimeType: "image/jpeg",
    width: saved.width,
    height: saved.height,
  };
}

// ---- Uploading -------------------------------------------------------------

/**
 * Attachments are stored in Cloudflare R2 through a small Worker (worker/),
 * which checks the Firebase sign-in token on every change.
 */
const FILES_URL = process.env.EXPO_PUBLIC_FILES_URL?.replace(/\/+$/, "");

function filesUrl(path: string) {
  if (!FILES_URL) {
    throw new Error(
      "File storage isn't set up yet. Add EXPO_PUBLIC_FILES_URL to .env.",
    );
  }
  return `${FILES_URL}${path}`;
}

async function authHeader() {
  const user = auth.currentUser;
  if (!user) throw new Error("Not signed in");
  return `Bearer ${await user.getIdToken()}`;
}

/** Message from a failed Worker response, falling back to a generic one. */
function errorMessage(body: string, fallback: string) {
  try {
    return (JSON.parse(body) as { error?: string }).error ?? fallback;
  } catch {
    return fallback;
  }
}

/** Thrown when uploading before the user's email is verified. */
export class EmailNotVerifiedError extends Error {
  constructor() {
    super(getStrings().verifyEmail.needed);
  }
}

/** Uploads a picked file and returns what to store on the item. */
export async function uploadAttachment(
  listId: string,
  file: PickedFile,
  onProgress: (fraction: number) => void,
): Promise<Attachment> {
  const user = auth.currentUser;
  if (!user) throw new Error("Not signed in");
  if (!user.emailVerified) throw new EmailNotVerifiedError();

  const blob = await (await fetch(file.uri)).blob();
  if (blob.size > MAX_UPLOAD_BYTES) {
    throw new Error(getStrings().list.tooLarge(file.name));
  }

  const query = `listId=${encodeURIComponent(listId)}&name=${encodeURIComponent(file.name)}`;
  const url = filesUrl(`/upload?${query}`);
  const authorization = `Bearer ${await verifiedIdToken(user)}`;

  let result: { key: string; url: string; size: number };
  try {
    // XMLHttpRequest, unlike fetch, reports upload progress.
    result = await new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open("PUT", url);
      xhr.setRequestHeader("Authorization", authorization);
      xhr.setRequestHeader("Content-Type", file.mimeType);
      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable) onProgress(event.loaded / event.total);
      };
      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          resolve(JSON.parse(xhr.responseText));
        } else if (xhr.status === 403) {
          reject(new EmailNotVerifiedError());
        } else {
          reject(new Error(errorMessage(xhr.responseText, "Upload failed")));
        }
      };
      xhr.onerror = () =>
        reject(new Error("Upload failed. Check your connection."));
      xhr.send(blob);
    });
  } finally {
    // React Native blobs hold native memory until closed.
    (blob as Blob & { close?: () => void }).close?.();
  }

  const attachment: Attachment = {
    kind: file.kind,
    url: result.url,
    path: result.key,
    name: file.name,
    size: result.size || file.size || blob.size,
    mimeType: file.mimeType,
  };
  // Firestore rejects undefined values, so only add fields that are set.
  if (file.width) attachment.width = file.width;
  if (file.height) attachment.height = file.height;
  if (file.durationMs) attachment.durationMs = Math.round(file.durationMs);
  if (file.voice) attachment.voice = true;
  return attachment;
}

// ---- Deleting --------------------------------------------------------------

async function deleteRequest(path: string) {
  const response = await fetch(filesUrl(path), {
    method: "DELETE",
    headers: { Authorization: await authHeader() },
  });
  if (!response.ok && response.status !== 404) {
    throw new Error(errorMessage(await response.text(), "Delete failed"));
  }
}

/** Deletes one attachment file; a file that's already gone is fine. */
export async function deleteAttachmentFile(path: string) {
  await deleteRequest(
    `/files/${path.split("/").map(encodeURIComponent).join("/")}`,
  );
}

/** Deletes every file stored for the signed-in user (account deletion). */
export async function deleteAllUserFiles() {
  await deleteRequest("/me/files");
}

// ---- Display helpers -------------------------------------------------------

export function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function formatDuration(ms: number) {
  const total = Math.max(0, Math.round(ms / 1000));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${minutes}:${seconds.toString().padStart(2, "0")}`;
}

/** Text shown for an attachment in the home screen's list preview. */
export function attachmentPreview(attachment: Attachment) {
  const t = getStrings().list;
  const duration = attachment.durationMs
    ? ` (${formatDuration(attachment.durationMs)})`
    : "";
  switch (attachment.kind) {
    case "image":
      return `📷 ${t.photo}`;
    case "video":
      return `🎥 ${t.video}${duration}`;
    case "audio":
      return attachment.voice
        ? `🎤 ${t.voiceMessage}${duration}`
        : `🎵 ${attachment.name}`;
    default:
      return `📄 ${attachment.name}`;
  }
}
