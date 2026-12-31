import { requireOptionalNativeModule } from "expo";

type MediaStorageModule = {
  /** Full path of the app's folder under Android/media/, or null. */
  rootPath(): string | null;
  /** Size in bytes of a file in that folder, or -1 if it isn't there. */
  size(path: string): number;
  /** Moves a downloaded file (file:// URI in the cache) to `path`. */
  saveFrom(fromUri: string, path: string): Promise<void>;
  delete(path: string): void;
  /** Opens the file in another app; false if no installed app can. */
  open(path: string, mimeType: string): Promise<boolean>;
};

/**
 * Android only, and only in builds that include this module: null on
 * iPhone, the web, Expo Go and older builds, which keep files private.
 */
export const MediaStorage =
  requireOptionalNativeModule<MediaStorageModule>("MediaStorage");
