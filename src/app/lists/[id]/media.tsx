import { Image } from "expo-image";
import { useLocalSearchParams } from "expo-router";
import { useMemo, useState } from "react";
import {
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";

import { AttachmentView } from "@/components/chat/attachment-view";
import { MediaViewer } from "@/components/chat/media-viewer";
import { openLink } from "@/components/chat/open-link";
import { SettingsPage } from "@/components/settings/settings-ui";
import { Icon, type IconName } from "@/components/ui/icon";
import { Tabs } from "@/components/ui/tabs";
import { useWhatsAppColors } from "@/constants/whatsapp";
import { useListItems } from "@/data/lists-store";
import type { Attachment, ListEntry } from "@/data/todo-lists";
import { formatBytes, formatDuration } from "@/lib/attachments";
import { useDateFormatter } from "@/lib/date-format";
import { firstUrl, hostname, shortenLinks, shortUrl } from "@/lib/links";
import { useStrings } from "@/lib/i18n";
import { deviceUri, openAttachment } from "@/lib/open-file";
import { DownloadButton } from "@/components/chat/download-button";
import { VideoThumbnailView } from "@/components/chat/video-thumbnail";
import { Alert } from "@/lib/alert";

type Tab = "media" | "audio" | "docs" | "links";

/** Three photos across on phones; more, about this wide, in big windows. */
const MIN_COLUMNS = 3;
const TILE_WIDTH = 200;
const GAP = 2;

/** An item with its attachment, for the media, audio and docs tabs. */
type WithAttachment = ListEntry & { attachment: Attachment };
type LinkEntry = { item: ListEntry; url: string };

/** Every photo, video, voice note, file and link in one list, like WhatsApp's. */
export default function ListMediaPage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const colors = useWhatsAppColors();
  const t = useStrings();
  const formatDate = useDateFormatter();
  // The grid's own width: in wide web windows the lists take up the left side.
  // Until it is measured, the window's width, which is right on phones.
  const window = useWindowDimensions();
  const [measured, setMeasured] = useState<number | null>(null);
  const width = measured ?? window.width;
  const { items, loading } = useListItems(id);
  const [tab, setTab] = useState<Tab>("media");
  const [viewing, setViewing] = useState<Attachment | null>(null);

  // Newest first, like WhatsApp.
  const { media, audio, docs, links } = useMemo(() => {
    const newest = [...items].reverse();
    const attached = newest.filter(
      (item): item is WithAttachment => !!item.attachment,
    );
    const ofKind = (...kinds: Attachment["kind"][]) =>
      attached.filter((item) => kinds.includes(item.attachment.kind));
    return {
      media: ofKind("image", "video"),
      audio: ofKind("audio"),
      docs: ofKind("file"),
      links: newest.flatMap((item): LinkEntry[] => {
        const url = item.link?.url ?? firstUrl(item.text);
        return url ? [{ item, url }] : [];
      }),
    };
  }, [items]);

  const columns = Math.max(MIN_COLUMNS, Math.floor(width / TILE_WIDTH));
  // Rounded down so a row never ends up wider than the grid.
  const tile = Math.max(0, Math.floor((width - GAP * (columns - 1)) / columns));

  const empty = (icon: IconName, text: string) =>
    loading ? undefined : (
      <View style={styles.empty}>
        <Icon name={icon} size={36} color={colors.icon} />
        <Text style={[styles.emptyText, { color: colors.subText }]}>
          {text}
        </Text>
      </View>
    );

  const meta = (item: ListEntry, ...parts: (string | false | undefined)[]) =>
    [...parts, formatDate.shortDate(item.createdAt)]
      .filter(Boolean)
      .join(" · ");

  return (
    <SettingsPage title={t.list.mediaLabel} scroll={false}>
      <Tabs
        tabs={[
          { value: "media", label: t.media.media },
          { value: "audio", label: t.media.audio },
          { value: "docs", label: t.media.docs },
          { value: "links", label: t.media.links },
        ]}
        value={tab}
        onChange={setTab}
      />

      {tab === "media" && (
        <FlatList
          // FlatList can't change its number of columns: start a new one.
          key={`media-${columns}`}
          onLayout={(event) => setMeasured(event.nativeEvent.layout.width)}
          data={media}
          numColumns={columns}
          keyExtractor={(item) => item.id}
          columnWrapperStyle={{ gap: GAP }}
          contentContainerStyle={{ gap: GAP, paddingBottom: 24 }}
          ListEmptyComponent={empty("gallery", t.media.noMedia)}
          renderItem={({ item }) => {
            const isVideo = item.attachment.kind === "video";
            return (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${isVideo ? t.list.video : t.list.photo}, ${formatDate.shortDate(item.createdAt)}`}
                onPress={() => setViewing(item.attachment)}
                style={({ pressed }) => [
                  { width: tile, height: tile },
                  styles.tile,
                  pressed && styles.pressed,
                ]}
              >
                {isVideo ? (
                  <>
                    <VideoThumbnailView attachment={item.attachment} />
                    <Icon name="play" size={30} color="#FFFFFF" />
                    <View style={styles.videoMeta}>
                      <Icon name="video" size={14} color="#FFFFFF" />
                      {item.attachment.durationMs ? (
                        <Text style={styles.videoMetaText}>
                          {formatDuration(item.attachment.durationMs)}
                        </Text>
                      ) : null}
                    </View>
                  </>
                ) : (
                  <Image
                    source={deviceUri(item.attachment) ?? item.attachment.url}
                    style={StyleSheet.absoluteFill}
                    contentFit="cover"
                    transition={150}
                    recyclingKey={item.id}
                    accessibilityIgnoresInvertColors
                  />
                )}
              </Pressable>
            );
          }}
        />
      )}

      {tab === "audio" && (
        <FlatList
          key="audio"
          data={audio}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          ListEmptyComponent={empty("audio", t.media.noAudio)}
          renderItem={({ item }) => (
            <View style={[styles.row, { borderBottomColor: colors.divider }]}>
              <View style={styles.grow}>
                <AttachmentView
                  attachment={item.attachment}
                  disabled={false}
                  onOpenMedia={setViewing}
                  onLongPress={() => {}}
                />
                <Text style={[styles.meta, { color: colors.subText }]}>
                  {meta(item, item.attachment.voice && t.list.voiceMessage)}
                </Text>
              </View>
            </View>
          )}
        />
      )}

      {tab === "docs" && (
        <FlatList
          key="docs"
          data={docs}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          ListEmptyComponent={empty("document", t.media.noDocs)}
          renderItem={({ item }) => {
            const extension =
              item.attachment.name.split(".").pop()?.toUpperCase() ?? "";
            return (
              <View
                style={[styles.docRow, { borderBottomColor: colors.divider }]}
              >
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t.media.open(item.attachment.name)}
                  onPress={() =>
                    openAttachment(item.attachment).catch((error) => {
                      console.warn("Couldn't open the file", error);
                      Alert.alert(t.media.openFailed, t.common.tryAgain);
                    })
                  }
                  style={({ pressed }) => [
                    styles.row,
                    styles.docOpen,
                    pressed && { backgroundColor: colors.pressed },
                  ]}
                >
                  <View
                    style={[styles.rowIcon, { backgroundColor: "#7F66FF" }]}
                  >
                    <Icon name="file" size={22} color="#FFFFFF" />
                  </View>
                  <View style={styles.grow}>
                    <Text
                      numberOfLines={2}
                      style={[styles.title, { color: colors.headerText }]}
                    >
                      {item.attachment.name}
                    </Text>
                    <Text style={[styles.meta, { color: colors.subText }]}>
                      {meta(item, formatBytes(item.attachment.size), extension)}
                    </Text>
                  </View>
                </Pressable>
                {/* Web only; beside the row's button, not inside it. */}
                <DownloadButton
                  attachment={item.attachment}
                  color={colors.subText}
                  style={styles.docDownload}
                />
              </View>
            );
          }}
        />
      )}

      {tab === "links" && (
        <FlatList
          key="links"
          data={links}
          keyExtractor={({ item }) => item.id}
          contentContainerStyle={styles.list}
          ListEmptyComponent={empty("globe", t.media.noLinks)}
          renderItem={({ item: { item, url } }) => (
            <Pressable
              accessibilityRole="link"
              onPress={() => openLink(url)}
              style={({ pressed }) => [
                styles.row,
                { borderBottomColor: colors.divider },
                pressed && { backgroundColor: colors.pressed },
              ]}
            >
              <View
                style={[styles.rowIcon, { backgroundColor: colors.linkCard }]}
              >
                {item.link?.icon ? (
                  <Image
                    source={item.link.icon}
                    style={styles.favicon}
                    contentFit="contain"
                    accessibilityIgnoresInvertColors
                  />
                ) : (
                  <Icon name="globe" size={22} color={colors.icon} />
                )}
              </View>
              <View style={styles.grow}>
                <Text
                  numberOfLines={2}
                  style={[styles.title, { color: colors.headerText }]}
                >
                  {item.link?.title || shortenLinks(item.text) || shortUrl(url)}
                </Text>
                <Text
                  numberOfLines={1}
                  style={[styles.meta, { color: colors.accent }]}
                >
                  {hostname(url)}
                </Text>
                <Text style={[styles.meta, { color: colors.subText }]}>
                  {meta(item)}
                </Text>
              </View>
            </Pressable>
          )}
        />
      )}

      <MediaViewer
        attachment={viewing}
        items={media.map((item) => item.attachment)}
        onClose={() => setViewing(null)}
      />
    </SettingsPage>
  );
}

const styles = StyleSheet.create({
  tile: {
    backgroundColor: "#1F2C34",
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  pressed: { opacity: 0.7 },
  videoMeta: {
    position: "absolute",
    left: 6,
    bottom: 4,
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
  },
  videoMetaText: { color: "#FFFFFF", fontSize: 11, fontWeight: "500" },
  list: { paddingBottom: 24 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  docRow: {
    flexDirection: "row",
    alignItems: "center",
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  docOpen: { flex: 1, borderBottomWidth: 0 },
  docDownload: { marginRight: 12 },
  rowIcon: {
    width: 44,
    height: 44,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  favicon: { width: 26, height: 26 },
  grow: { flex: 1, minWidth: 0 },
  title: { fontSize: 16 },
  meta: { fontSize: 13, marginTop: 2 },
  empty: {
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 32,
    paddingTop: 48,
  },
  emptyText: { fontSize: 14, textAlign: "center" },
});
