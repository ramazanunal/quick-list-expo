import { router } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  Pressable,
  ScrollView,
  SectionList,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { EventRow } from "@/components/calendar/event-row";
import { MonthGrid, type DayMarks } from "@/components/calendar/month-grid";
import { EventDialog } from "@/components/chat/event-dialog";
import { SettingsPage } from "@/components/settings/settings-ui";
import { Icon } from "@/components/ui/icon";
import { Tabs } from "@/components/ui/tabs";
import { useWhatsAppColors } from "@/constants/whatsapp";
import { useLists, type CalendarEvent } from "@/data/lists-store";
import { useEventCreator } from "@/hooks/use-event-creator";
import { startOfDay, useDateFormatter } from "@/lib/date-format";
import { useDeviceDateSettings } from "@/lib/device-locale";
import { occurrences } from "@/lib/repeat";
import { useStrings } from "@/lib/i18n";
import { useWideLayout } from "@/lib/wide-layout";

type Tab = "calendar" | "events";

/** One occurrence of an event; repeating events have many. */
type Occurrence = CalendarEvent & { startAt: number };

const DAY = 86_400_000;
/** How far the Events tab looks ahead and back for repeating events. */
const EVENTS_WINDOW = 90 * DAY;
type EventsFilter = "upcoming" | "past";

export default function CalendarScreen() {
  const colors = useWhatsAppColors();
  const t = useStrings();
  const formatDate = useDateFormatter();
  const { firstWeekday } = useDeviceDateSettings();
  const { events, lists } = useLists();
  const [tab, setTab] = useState<Tab>("calendar");
  const insets = useSafeAreaInsets();
  // Wide web windows: the calendar and the events list side by side.
  const wide = useWideLayout();
  const { createEvent, saveEvent, dialogs } = useEventCreator();
  // The event being edited; kept while the dialog fades out.
  const [editing, setEditing] = useState<{
    open: boolean;
    event?: Occurrence;
  }>({ open: false });
  // Day the new-event dialog starts on; undefined starts at the next hour.
  const [creating, setCreating] = useState<{ open: boolean; day?: number }>({
    open: false,
  });
  const newEvent = (day?: number) => setCreating({ open: true, day });

  // Current time, refreshed every minute, for "today" and upcoming/past.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(timer);
  }, []);
  const today = startOfDay(now);

  const [selectedDay, setSelectedDay] = useState(today);
  const [month, setMonth] = useState(today);
  const [filter, setFilter] = useState<EventsFilter>("upcoming");

  const listsById = useMemo(
    () => new Map(lists.map((list) => [list.id, list])),
    [lists],
  );
  // Events whose list was just deleted may linger for a moment; hide them.
  const visibleEvents = useMemo(
    () => events.filter((event) => listsById.has(event.listId)),
    [events, listsById],
  );

  /** Occurrences in [from, to), soonest first. */
  const expand = useCallback(
    (
      from: (event: CalendarEvent) => number,
      to: (event: CalendarEvent) => number,
      limit?: number,
    ) =>
      visibleEvents
        .flatMap((event) =>
          occurrences(
            event.at,
            event.repeat,
            from(event),
            to(event),
            limit,
          ).map((at): Occurrence => ({ ...event, at, startAt: event.at })),
        )
        .sort((a, b) => a.at - b.at),
    [visibleEvents],
  );

  const marks = useMemo<DayMarks>(() => {
    const map: DayMarks = new Map();
    // The shown month plus the grey days of the weeks around it.
    const shown = new Date(month);
    const from = new Date(shown.getFullYear(), shown.getMonth(), -7).getTime();
    const to = new Date(
      shown.getFullYear(),
      shown.getMonth() + 1,
      14,
    ).getTime();
    for (const event of expand(
      () => from,
      () => to,
    )) {
      const day = startOfDay(event.at);
      const mark = map.get(day) ?? { count: 0, allDone: true };
      map.set(day, {
        count: mark.count + 1,
        allDone: mark.allDone && event.done,
      });
    }
    return map;
  }, [expand, month]);

  const dayEvents = useMemo(() => {
    const end = new Date(selectedDay);
    end.setDate(end.getDate() + 1);
    return expand(
      () => selectedDay,
      () => end.getTime(),
    );
  }, [expand, selectedDay]);

  const sections = useMemo(() => {
    const upcoming = filter === "upcoming";
    // One-time events show however far away they are; repeating ones show
    // their occurrences within EVENTS_WINDOW.
    const chosen = upcoming
      ? expand(
          () => now + 1,
          (e) => (e.repeat ? now + EVENTS_WINDOW : Infinity),
          30,
        )
      : expand(
          (e) => (e.repeat ? now - EVENTS_WINDOW : -Infinity),
          () => now + 1,
        )
          .reverse()
          .filter(
            // Keep the 30 most recent past occurrences of each event.
            (() => {
              const seen = new Map<string, number>();
              return (event: Occurrence) => {
                const count = (seen.get(event.itemId) ?? 0) + 1;
                seen.set(event.itemId, count);
                return count <= 30;
              };
            })(),
          );
    const byDay = new Map<number, Occurrence[]>();
    for (const event of chosen) {
      const day = startOfDay(event.at);
      byDay.set(day, [...(byDay.get(day) ?? []), event]);
    }
    return [...byDay].map(([day, data]) => ({ day, data }));
  }, [expand, filter, now]);

  const openList = (listId: string) =>
    router.push({ pathname: "/lists/[id]", params: { id: listId } });

  const selectDay = (day: number) => {
    setSelectedDay(day);
    // Tapping a grey day from the next/previous month moves there.
    setMonth(day);
  };

  const goToToday = () => {
    setSelectedDay(today);
    setMonth(today);
  };

  /** The chosen day's events and "Add event on this day". */
  const dayPane = (
    <View>
      <View
        style={[
          styles.dayHeader,
          { borderTopColor: colors.divider },
          wide && styles.dayHeaderTop,
        ]}
      >
        <Text
          accessibilityRole="header"
          style={[styles.dayTitle, { color: colors.headerText }]}
        >
          {formatDate.eventDay(selectedDay)}
        </Text>
        {(selectedDay !== today || startOfDay(month) !== startOfDay(today)) && (
          <Pressable accessibilityRole="button" hitSlop={8} onPress={goToToday}>
            <Text style={[styles.todayButton, { color: colors.accent }]}>
              {t.dates.today}
            </Text>
          </Pressable>
        )}
      </View>

      {dayEvents.length === 0 ? (
        <EmptyState text={t.calendar.noneOnDay} />
      ) : (
        // Upcoming first, then the ones whose time has passed.
        [
          {
            label: t.calendar.upcoming,
            data: dayEvents.filter((e) => e.at > now),
          },
          {
            label: t.calendar.past,
            data: dayEvents.filter((e) => e.at <= now),
          },
        ]
          .filter((group) => group.data.length > 0)
          .map((group) => (
            <View key={group.label}>
              <Text
                accessibilityRole="header"
                style={[styles.groupLabel, { color: colors.subText }]}
              >
                {group.label.toUpperCase()}
              </Text>
              {group.data.map((event) => (
                <EventRow
                  key={`${event.itemId}-${event.at}`}
                  event={event}
                  list={listsById.get(event.listId)}
                  now={now}
                  formatDate={formatDate}
                  onPress={() => openList(event.listId)}
                  onLongPress={() => setEditing({ open: true, event })}
                />
              ))}
            </View>
          ))
      )}

      <Pressable
        accessibilityRole="button"
        onPress={() => newEvent(selectedDay)}
        style={({ pressed }) => [
          styles.addRow,
          pressed && { backgroundColor: colors.pressed },
        ]}
      >
        <View style={[styles.addIcon, { backgroundColor: colors.accent }]}>
          <Icon name="add" size={20} color={colors.badgeText} />
        </View>
        <Text style={[styles.addText, { color: colors.accent }]}>
          {t.calendar.addOnDay}
        </Text>
      </Pressable>
    </View>
  );

  return (
    <SettingsPage title={t.home.calendar} scroll={false}>
      {/* Wide windows have room for both: no tabs. */}
      {!wide && (
        <Tabs
          tabs={[
            { value: "calendar", label: t.home.calendar },
            { value: "events", label: t.calendar.events },
          ]}
          value={tab}
          onChange={setTab}
        />
      )}

      {wide ? (
        // The month on the left, the chosen day's events on the right.
        <View style={styles.panesWide}>
          <View
            style={[styles.calendarPane, { borderRightColor: colors.divider }]}
          >
            <MonthGrid
              month={month}
              selectedDay={selectedDay}
              today={today}
              marks={marks}
              firstWeekday={firstWeekday}
              formatDate={formatDate}
              onSelectDay={selectDay}
              onChangeMonth={setMonth}
            />
          </View>
          <ScrollView
            style={styles.dayPane}
            contentContainerStyle={[styles.scroll, styles.dayPaneContent]}
          >
            {dayPane}
          </ScrollView>
        </View>
      ) : tab === "calendar" ? (
        <ScrollView contentContainerStyle={styles.scroll}>
          <MonthGrid
            month={month}
            selectedDay={selectedDay}
            today={today}
            marks={marks}
            firstWeekday={firstWeekday}
            formatDate={formatDate}
            onSelectDay={selectDay}
            onChangeMonth={setMonth}
          />
          {dayPane}
        </ScrollView>
      ) : (
        <SectionList
          sections={sections}
          keyExtractor={(event) => `${event.itemId}-${event.at}`}
          contentContainerStyle={styles.scroll}
          stickySectionHeadersEnabled
          ListHeaderComponent={
            <View style={styles.filters}>
              {(["upcoming", "past"] as const).map((value) => {
                const active = filter === value;
                return (
                  <Pressable
                    key={value}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    onPress={() => setFilter(value)}
                    style={[
                      styles.chip,
                      {
                        backgroundColor: active
                          ? colors.chipSelected
                          : colors.chip,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        {
                          color: active
                            ? colors.chipTextSelected
                            : colors.chipText,
                        },
                      ]}
                    >
                      {value === "upcoming"
                        ? t.calendar.upcoming
                        : t.calendar.past}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          }
          renderSectionHeader={({ section }) => (
            <Text
              accessibilityRole="header"
              style={[
                styles.sectionHeader,
                { color: colors.subText, backgroundColor: colors.background },
              ]}
            >
              {formatDate.eventDay(section.day)}
              {Math.abs(section.day - today) < 7 * 24 * 60 * 60 * 1000
                ? ` · ${formatDate.shortDate(section.day)}`
                : ""}
            </Text>
          )}
          renderItem={({ item: event }) => (
            <EventRow
              event={event}
              list={listsById.get(event.listId)}
              now={now}
              formatDate={formatDate}
              onPress={() => openList(event.listId)}
              onLongPress={() => setEditing({ open: true, event })}
            />
          )}
          ListEmptyComponent={
            <EmptyState
              text={
                filter === "upcoming"
                  ? t.calendar.noUpcoming
                  : t.calendar.noPast
              }
            />
          }
        />
      )}

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t.calendar.newEvent}
        onPress={() =>
          newEvent(wide || tab === "calendar" ? selectedDay : undefined)
        }
        style={({ pressed }) => [
          styles.fab,
          {
            backgroundColor: colors.accent,
            bottom: 20 + insets.bottom,
            opacity: pressed ? 0.85 : 1,
          },
        ]}
      >
        <Icon name="add" size={26} color={colors.badgeText} />
      </Pressable>

      <EventDialog
        visible={creating.open}
        initialDay={creating.day}
        lists={lists}
        onCreate={(event) => {
          if (event.listId) createEvent(event.listId, event);
          // Show the new event's day.
          setSelectedDay(startOfDay(event.when.getTime()));
          setMonth(event.when.getTime());
        }}
        onClose={() => setCreating((c) => ({ ...c, open: false }))}
      />
      <EventDialog
        visible={editing.open}
        editing={
          editing.event && { ...editing.event, at: editing.event.startAt }
        }
        onCreate={(event) =>
          editing.event &&
          saveEvent(editing.event.listId, editing.event.itemId, event)
        }
        onClose={() => setEditing((current) => ({ ...current, open: false }))}
      />
      {dialogs}
    </SettingsPage>
  );
}

function EmptyState({ text }: { text: string }) {
  const colors = useWhatsAppColors();
  return (
    <View style={styles.empty}>
      <Icon name="calendar" size={36} color={colors.icon} />
      <Text style={[styles.emptyText, { color: colors.subText }]}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  scroll: { paddingBottom: 96 },
  panesWide: { flex: 1, flexDirection: "row" },
  calendarPane: {
    width: 380,
    flexShrink: 0,
    borderRightWidth: StyleSheet.hairlineWidth,
  },
  dayPane: { flex: 1 },
  // Nothing above it on the right: no divider.
  dayHeaderTop: { marginTop: 0, borderTopWidth: 0 },
  // The day as a readable column in the middle.
  dayPaneContent: { alignSelf: "center", width: "100%", maxWidth: 720 },
  addRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  addIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  addText: { fontSize: 15, fontWeight: "600" },
  fab: {
    position: "absolute",
    right: 16,
    width: 56,
    height: 56,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    elevation: 4,
    shadowColor: "#000",
    shadowOpacity: 0.2,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
  },
  dayHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 4,
    marginTop: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  groupLabel: {
    fontSize: 12,
    fontWeight: "600",
    letterSpacing: 0.6,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 2,
  },
  dayTitle: { fontSize: 16, fontWeight: "600" },
  todayButton: { fontSize: 15, fontWeight: "600" },
  filters: {
    flexDirection: "row",
    gap: 8,
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 4,
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 16,
  },
  chipText: { fontSize: 14, fontWeight: "500" },
  sectionHeader: {
    fontSize: 14,
    fontWeight: "600",
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 6,
  },
  empty: {
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 32,
    paddingTop: 32,
  },
  emptyText: { fontSize: 14, textAlign: "center" },
});
