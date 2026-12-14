import { Pressable, StyleSheet, Text, View } from "react-native";

import { Icon } from "@/components/ui/icon";
import { useWhatsAppColors } from "@/constants/whatsapp";
import { startOfDay, type DateFormatter } from "@/lib/date-format";
import { useStrings } from "@/lib/i18n";

/** Per day (start-of-day ms): how many events, and whether all are done. */
export type DayMarks = Map<number, { count: number; allDone: boolean }>;

type MonthGridProps = {
  /** Any time in the month to show. */
  month: number;
  selectedDay: number;
  today: number;
  marks: DayMarks;
  /** 0 = Sunday … 6 = Saturday. */
  firstWeekday: number;
  formatDate: DateFormatter;
  onSelectDay: (day: number) => void;
  onChangeMonth: (month: number) => void;
};

/** The days shown for a month: whole weeks, starting on firstWeekday. */
function monthDays(month: number, firstWeekday: number) {
  const first = new Date(month);
  first.setDate(1);
  first.setHours(0, 0, 0, 0);
  const lead = (first.getDay() - firstWeekday + 7) % 7;
  const daysInMonth = new Date(
    first.getFullYear(),
    first.getMonth() + 1,
    0,
  ).getDate();
  const total = Math.ceil((lead + daysInMonth) / 7) * 7;
  return Array.from({ length: total }, (_, i) =>
    // new Date(y, m, d) handles overflow into the next/previous month and
    // daylight saving changes, unlike adding 24 hours at a time.
    new Date(first.getFullYear(), first.getMonth(), 1 - lead + i).getTime(),
  );
}

function shiftMonth(month: number, by: number) {
  const date = new Date(month);
  return new Date(date.getFullYear(), date.getMonth() + by, 1).getTime();
}

export function MonthGrid({
  month,
  selectedDay,
  today,
  marks,
  firstWeekday,
  formatDate,
  onSelectDay,
  onChangeMonth,
}: MonthGridProps) {
  const colors = useWhatsAppColors();
  const t = useStrings();
  const shownMonth = new Date(month).getMonth();
  const days = monthDays(month, firstWeekday);
  const weekdays = Array.from({ length: 7 }, (_, i) => (firstWeekday + i) % 7);

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t.calendar.previousMonth}
          hitSlop={12}
          onPress={() => onChangeMonth(shiftMonth(month, -1))}
          style={styles.arrow}
        >
          <Icon name="chevronLeft" color={colors.headerIcon} />
        </Pressable>
        <Text
          accessibilityRole="header"
          style={[styles.title, { color: colors.headerText }]}
        >
          {formatDate.monthTitle(month)}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t.calendar.nextMonth}
          hitSlop={12}
          onPress={() => onChangeMonth(shiftMonth(month, 1))}
          style={styles.arrow}
        >
          <Icon name="chevronRight" color={colors.headerIcon} />
        </Pressable>
      </View>

      <View style={styles.row}>
        {weekdays.map((day) => (
          <Text
            key={day}
            style={[styles.weekday, { color: colors.subText }]}
            importantForAccessibility="no"
          >
            {formatDate.weekdayLetter(day)}
          </Text>
        ))}
      </View>

      <View style={styles.grid}>
        {days.map((day) => {
          const date = new Date(day);
          const inMonth = date.getMonth() === shownMonth;
          const isToday = day === today;
          const isSelected = day === selectedDay;
          const mark = marks.get(startOfDay(day));
          const label = `${formatDate.longDate(day)}${
            mark ? `, ${t.calendar.eventCount(mark.count)}` : ""
          }`;

          return (
            <Pressable
              key={day}
              accessibilityRole="button"
              accessibilityLabel={label}
              accessibilityState={{ selected: isSelected }}
              onPress={() => onSelectDay(day)}
              style={styles.cell}
            >
              <View
                style={[
                  styles.dayCircle,
                  isSelected && { backgroundColor: colors.accent },
                  !isSelected &&
                    isToday && { borderColor: colors.accent, borderWidth: 1.5 },
                ]}
              >
                <Text
                  style={[
                    styles.dayNumber,
                    {
                      color: isSelected
                        ? colors.badgeText
                        : inMonth
                          ? colors.headerText
                          : colors.subText,
                    },
                    !inMonth && styles.outside,
                    (isToday || isSelected) && styles.bold,
                  ]}
                >
                  {date.getDate()}
                </Text>
              </View>
              <View
                style={[
                  styles.dot,
                  mark && {
                    backgroundColor: mark.allDone
                      ? colors.subText
                      : colors.accent,
                  },
                ]}
              />
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { paddingHorizontal: 8, paddingTop: 8 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 4,
    marginBottom: 8,
  },
  arrow: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  title: { fontSize: 18, fontWeight: "600" },
  row: { flexDirection: "row" },
  weekday: {
    width: `${100 / 7}%`,
    textAlign: "center",
    fontSize: 13,
    fontWeight: "500",
    paddingVertical: 6,
  },
  grid: { flexDirection: "row", flexWrap: "wrap" },
  cell: {
    width: `${100 / 7}%`,
    alignItems: "center",
    paddingVertical: 3,
  },
  dayCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: "center",
    justifyContent: "center",
  },
  dayNumber: { fontSize: 15 },
  outside: { opacity: 0.5 },
  bold: { fontWeight: "700" },
  dot: { width: 6, height: 6, borderRadius: 3, marginTop: 3 },
});
