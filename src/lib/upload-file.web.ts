import { sendBlob, type SendFileOptions } from "@/lib/upload-xhr";

/** Browsers read picked files quickly as blobs. */
export function sendFile(options: SendFileOptions) {
  return sendBlob(options);
}
