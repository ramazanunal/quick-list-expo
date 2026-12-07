import { router } from "expo-router";
import { useEffect, useMemo, useState } from "react";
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

type Tab = "calendar" | "events";
type EventsFilter = "upcoming" | "past";

export default function CalendarScreen() {
  const colors = useWhatsAppColors();
  const formatDate = useDateFormatter();
  const { firstWeekday } = useDeviceDateSettings();
  const { events, lists } = useLists();
  const [tab, setTab] = useState<Tab>("calendar");
  const insets = useSafeAreaInsets();
  const { createEvent, dialogs } = useEventCreator();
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

  const marks = useMemo<DayMarks>(() => {
    const map: DayMarks = new Map();
    for (const event of visibleEvents) {
      const day = startOfDay(event.at);
      const mark = map.get(day) ?? { count: 0, allDone: true };
      map.set(day, {
        count: mark.count + 1,
        allDone: mark.allDone && event.done,
      });
    }
    return map;
  }, [visibleEvents]);

  const dayEvents = visibleEvents.filter(
    (event) => startOfDay(event.at) === selectedDay,
  );

  const sections = useMemo(() => {
    const upcoming = filter === "upcoming";
    const chosen = visibleEvents
      .filter((event) => (upcoming ? event.at >= today : event.at < today))
      .sort((a, b) => (upcoming ? a.at - b.at : b.at - a.at));
    const byDay = new Map<number, CalendarEvent[]>();
    for (const event of chosen) {
      const day = startOfDay(event.at);
      byDay.set(day, [...(byDay.get(day) ?? []), event]);
    }
    return [...byDay].map(([day, data]) => ({ day, data }));
  }, [visibleEvents, filter, today]);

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

  return (
    <SettingsPage title="Calendar" scroll={false}>
      <Tabs
        tabs={[
          { value: "calendar", label: "Calendar" },
          { value: "events", label: "Events" },
        ]}
        value={tab}
        onChange={setTab}
      />

      {tab === "calendar" ? (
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

          <View style={[styles.dayHeader, { borderTopColor: colors.divider }]}>
            <Text
              accessibilityRole="header"
              style={[styles.dayTitle, { color: colors.headerText }]}
            >
              {formatDate.eventDay(selectedDay)}
            </Text>
            {(selectedDay !== today ||
              startOfDay(month) !== startOfDay(today)) && (
              <Pressable
                accessibilityRole="button"
                hitSlop={8}
                onPress={goToToday}
              >
                <Text style={[styles.todayButton, { color: colors.accent }]}>
                  Today
                </Text>
              </Pressable>
            )}
          </View>

          {dayEvents.length === 0 ? (
            <EmptyState text="No events on this day." />
          ) : (
            dayEvents.map((event) => (
              <EventRow
                key={event.itemId}
                event={event}
                list={listsById.get(event.listId)}
                now={now}
                formatDate={formatDate}
                onPress={() => openList(event.listId)}
              />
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
              Add event on this day
            </Text>
          </Pressable>
        </ScrollView>
      ) : (
        <SectionList
          sections={sections}
          keyExtractor={(event) => event.itemId}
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
                      {value === "upcoming" ? "Upcoming" : "Past"}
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
            />
          )}
          ListEmptyComponent={
            <EmptyState
              text={
                filter === "upcoming"
                  ? "No upcoming events. Tap + to add one."
                  : "No past events."
              }
            />
          }
        />
      )}

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="New event"
        onPress={() => newEvent(tab === "calendar" ? selectedDay : undefined)}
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
      {dialogs}
    </SettingsPage>
  );
}

function EmptyState({ text }: { text: string }) {
  const colors = useWhatsAppColors();
  return (
    <View style={styles.empty}>
      <Icon name="calendar" size={36} color={colors.subText} />
      <Text style={[styles.emptyText, { color: colors.subText }]}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  scroll: { paddingBottom: 96 },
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
