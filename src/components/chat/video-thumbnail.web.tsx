import type { Attachment } from "@/data/todo-lists";

/**
 * Browsers draw a video's opening frame themselves: a muted, paused video
 * that loads only enough to show it, filling its parent.
 */
export function VideoThumbnailView({ attachment }: { attachment: Attachment }) {
  return (
    <video
      src={`${attachment.url}#t=0.5`}
      preload="metadata"
      muted
      playsInline
      aria-hidden
      tabIndex={-1}
      style={{
        position: "absolute",
        inset: 0,
        width: "100%",
        height: "100%",
        objectFit: "cover",
        pointerEvents: "none",
      }}
    />
  );
}
