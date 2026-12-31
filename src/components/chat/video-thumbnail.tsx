import { Image } from "expo-image";
import { createVideoPlayer, type VideoThumbnail } from "expo-video";
import { useEffect, useState } from "react";
import { StyleSheet } from "react-native";

import type { Attachment } from "@/data/todo-lists";
import { deviceUri } from "@/lib/open-file";

/** Where in the video the picture is taken: past a fade-in from black. */
const FRAME_AT_SECONDS = 0.5;
/** Big enough for a bubble or a grid tile, small enough to keep many. */
const MAX_WIDTH = 480;
/** Players open at once while making pictures, so long lists stay smooth. */
const AT_ONCE = 2;
const LOAD_TIMEOUT_MS = 20000;

/**
 * The video's first moments as a still picture, like WhatsApp's video
 * previews, filling its parent. Nothing is shown until it's ready, or if
 * the video can't be read.
 */
export function VideoThumbnailView({ attachment }: { attachment: Attachment }) {
  const thumbnail = useVideoThumbnail(attachment);
  if (!thumbnail) return null;
  return (
    <Image
      source={thumbnail}
      style={StyleSheet.absoluteFill}
      contentFit="cover"
      transition={150}
      accessibilityIgnoresInvertColors
    />
  );
}

function useVideoThumbnail(attachment: Attachment) {
  const { url } = attachment;
  const [thumbnail, setThumbnail] = useState<VideoThumbnail | null>(null);
  useEffect(() => {
    let active = true;
    // From the phone's copy if there is one: no data used. Android's frame
    // reader takes a file:// path literally, so "%20" must be a space again.
    const saved = deviceUri(attachment);
    const source = saved ? decodeURI(saved) : url;
    thumbnailFor(url, source).then((result) => {
      if (active) setThumbnail(result);
    });
    return () => {
      active = false;
    };
    // The picture belongs to the file, whichever copy it's read from.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url]);
  return thumbnail;
}

/** One picture per video for as long as the app runs. */
const made = new Map<string, Promise<VideoThumbnail | null>>();

function thumbnailFor(key: string, uri: string) {
  let pending = made.get(key);
  if (!pending) {
    pending = queued(() => makeThumbnail(uri));
    made.set(key, pending);
  }
  return pending;
}

let running = 0;
const waiting: (() => void)[] = [];

/** Runs at most AT_ONCE jobs together; the rest wait their turn. */
async function queued<T>(job: () => Promise<T>) {
  if (running >= AT_ONCE) {
    await new Promise<void>((resolve) => waiting.push(resolve));
  }
  running++;
  try {
    return await job();
  } finally {
    running--;
    waiting.shift()?.();
  }
}

async function makeThumbnail(uri: string): Promise<VideoThumbnail | null> {
  const player = createVideoPlayer(uri);
  try {
    player.muted = true;
    await loaded(player);
    const [thumbnail] = await player.generateThumbnailsAsync(
      Math.min(FRAME_AT_SECONDS, Math.max(player.duration / 2, 0)),
      { maxWidth: MAX_WIDTH },
    );
    return thumbnail ?? null;
  } catch (error) {
    console.warn("Couldn't make a video preview", error);
    return null;
  } finally {
    // Players made outside a component must be let go of by hand.
    player.release();
  }
}

/** Waits until the player has read the video (or gives up). */
function loaded(player: ReturnType<typeof createVideoPlayer>) {
  return new Promise<void>((resolve, reject) => {
    if (player.status === "readyToPlay") return resolve();
    const timer = setTimeout(() => {
      subscription.remove();
      reject(new Error("The video took too long to load."));
    }, LOAD_TIMEOUT_MS);
    const subscription = player.addListener("statusChange", ({ status }) => {
      if (status === "readyToPlay" || status === "error") {
        clearTimeout(timer);
        subscription.remove();
        if (status === "readyToPlay") resolve();
        else reject(new Error("The video couldn't be read."));
      }
    });
  });
}
