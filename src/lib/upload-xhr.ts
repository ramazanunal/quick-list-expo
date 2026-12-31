export type UploadResponse = { status: number; body: string };

export type SendFileOptions = {
  url: string;
  uri: string;
  mimeType: string;
  authorization: string;
  onProgress: (fraction: number) => void;
};

/**
 * Reads the file into a blob and PUTs it with XMLHttpRequest, which (unlike
 * fetch) reports upload progress. Fast in browsers; on phones it's only the
 * fallback, as React Native copies the blob through base64.
 */
export async function sendBlob({
  url,
  uri,
  mimeType,
  authorization,
  onProgress,
}: SendFileOptions): Promise<UploadResponse> {
  const blob = await (await fetch(uri)).blob();
  try {
    return await new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open("PUT", url);
      xhr.setRequestHeader("Authorization", authorization);
      xhr.setRequestHeader("Content-Type", mimeType);
      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable) onProgress(event.loaded / event.total);
      };
      xhr.onload = () =>
        resolve({ status: xhr.status, body: xhr.responseText });
      xhr.onerror = () =>
        reject(new Error("Upload failed. Check your connection."));
      xhr.send(blob);
    });
  } finally {
    // React Native blobs hold native memory until closed.
    (blob as Blob & { close?: () => void }).close?.();
  }
}
