import { File } from "expo-file-system";

import {
  sendBlob,
  type SendFileOptions,
  type UploadResponse,
} from "@/lib/upload-xhr";

/**
 * Uploads straight from the file on disk, natively: no copy of a large video
 * into JavaScript memory first. Anything that isn't a plain local file falls
 * back to the blob upload.
 */
export async function sendFile(
  options: SendFileOptions,
): Promise<UploadResponse> {
  const { url, uri, mimeType, authorization, onProgress } = options;
  const file = uri.startsWith("file://") ? new File(uri) : null;
  if (!file?.exists) return sendBlob(options);

  try {
    const result = await file.upload(url, {
      httpMethod: "PUT",
      headers: { Authorization: authorization, "Content-Type": mimeType },
      mimeType,
      onProgress: ({ bytesSent, totalBytes }) => {
        if (totalBytes > 0) onProgress(bytesSent / totalBytes);
      },
    });
    return { status: result.status, body: result.body };
  } catch (error) {
    console.warn("Upload failed", error);
    throw new Error("Upload failed. Check your connection.");
  }
}
