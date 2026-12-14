import DateTimePicker, {
  DateTimePickerAndroid,
} from "@react-native-community/datetimepicker";
import { useState } from "react";
import {
  KeyboardAvoidingView,
  Modal,
  ScrollView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import { ThemedSwitch } from "@/components/ui/themed-switch";
import { WebDateInput } from "@/components/ui/web-date-input";
import { Icon, type IconName } from "@/components/ui/icon";
import { useWhatsAppColors } from "@/constants/whatsapp";
import type { TodoList } from "@/data/todo-lists";
import { startOfDay, useDateFormatter } from "@/lib/date-format";
import {
  isPreset,
  REPEAT_PRESETS,
  REPEAT_UNITS,
  repeatLabel,
  sameRepeat,
  type Repeat,
} from "@/lib/repeat";
import {
  offsetSentence,
  offsetLabel,
  REMINDER_OFFSETS,
} from "@/lib/reminder-offsets";
import { lowerFirst, useStrings } from "@/lib/i18n";

export type NewEvent = {
  title: string;
  when: Date;
  remind: boolean;
  /** Minutes before the event to remind (0 = at the event). */
  remindBefore: number;
  addToCalendar: boolean;
  /** How the event repeats; undefined for a one-time event. */
  repeat?: Repeat;
  /** The chosen list, when the dialog shows a list picker. */
  listId?: string;
};

type EventDialogProps = {
  visible: boolean;
  /** Day to start on (any time that day); defaults to the next hour. */
  initialDay?: number;
  /** Pass lists to let the user choose one (e.g. from the calendar). */
  lists?: TodoList[];
  initialListId?: string;
  /** An existing event to edit; the dialog then saves instead of creating. */
  editing?: {
    title: string;
    at: number;
    remind: boolean;
    remindBefore: number;
    repeat?: Repeat;
  };
  onCreate: (event: NewEvent) => void;
  onClose: () => void;
};

/** WhatsApp-style dialog to create or edit an event: name, date, time, reminder. */
export function EventDialog(props: EventDialogProps) {
  // Mount the form only while open, so it starts fresh each time.
  return (
    <Modal
      visible={props.visible}
      transparent
      animationType="fade"
      onRequestClose={props.onClose}
    >
      {props.visible && <EventForm {...props} />}
    </Modal>
  );
}

/**
 * Default start: the next full hour today, or 9:00 on another chosen day.
 */
function defaultStart(day?: number) {
  const date = new Date();
  if (day === undefined || startOfDay(day) === startOfDay(date.getTime())) {
    date.setHours(date.getHours() + 1, 0, 0, 0);
    return date;
  }
  const start = new Date(day);
  start.setHours(9, 0, 0, 0);
  return start;
}

function EventForm({
  initialDay,
  lists,
  initialListId,
  editing,
  onCreate,
  onClose,
}: EventDialogProps) {
  const colors = useWhatsAppColors();
  const t = useStrings();
  const formatDate = useDateFormatter();
  const [title, setTitle] = useState(editing?.title ?? "");
  const [when, setWhen] = useState(() =>
    editing ? new Date(editing.at) : defaultStart(initialDay),
  );
  const [listId, setListId] = useState(initialListId ?? lists?.[0]?.id);
  const [pickingList, setPickingList] = useState(false);
  const list = lists?.find((l) => l.id === listId);
  const [remind, setRemind] = useState(editing?.remind ?? true);
  // Repeat and reminder options fold away, one open at a time.
  const [open, setOpen] = useState<"repeat" | "remind" | null>(null);
  const [addToCalendar, setAddToCalendar] = useState(false);

  // Time the dialog opened; close enough for the "already passed" hint.
  const [openedAt] = useState(() => Date.now());
  const [repeat, setRepeat] = useState(editing?.repeat);
  const [customRepeat, setCustomRepeat] = useState(
    () => !!editing?.repeat && !isPreset(editing.repeat),
  );
  // A repeating event keeps coming back, so a past start is fine.
  const inPast = !repeat && when.getTime() <= openedAt;
  const [remindBefore, setRemindBefore] = useState(editing?.remindBefore ?? 0);
  // "Custom…" picks the reminder's own date and time; it's stored as minutes
  // before the event, so moving the event moves its reminder too.
  const [custom, setCustom] = useState(
    () => !(REMINDER_OFFSETS as readonly number[]).includes(remindBefore),
  );
  const reminderAt = new Date(when.getTime() - remindBefore * 60_000);
  const setReminderAt = (date: Date) => {
    const minutes = Math.round((when.getTime() - date.getTime()) / 60_000);
    // A reminder after the event makes no sense; remind at the event then.
    setRemindBefore(Math.max(minutes, 0));
  };

  const openCustom = () => {
    setRemind(true);
    setCustom(true);
    if (Platform.OS !== "android") return;
    // Android shows date and time as two dialogs, one after the other.
    DateTimePickerAndroid.open({
      value: reminderAt,
      mode: "date",
      maximumDate: when,
      // Called only when a value is chosen (cancelling calls onDismiss).
      onValueChange: (_event, day) => {
        DateTimePickerAndroid.open({
          value: reminderAt,
          mode: "time",
          onValueChange: (_timeEvent, time) => {
            const picked = new Date(day);
            picked.setHours(time.getHours(), time.getMinutes(), 0, 0);
            setReminderAt(picked);
          },
        });
      },
    });
  };

  const sectionHeader = (
    key: "repeat" | "remind",
    icon: IconName,
    label: string,
    value: string,
  ) => {
    const expanded = open === key;
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${value}`}
        accessibilityState={{ expanded }}
        onPress={() => setOpen(expanded ? null : key)}
        style={styles.row}
      >
        <Icon name={icon} size={22} color={colors.icon} />
        <Text
          style={[styles.rowText, styles.grow, { color: colors.headerText }]}
        >
          {label}
        </Text>
        <Text
          numberOfLines={1}
          style={[
            styles.rowValue,
            { color: expanded ? colors.accent : colors.subText },
          ]}
        >
          {value}
        </Text>
        <Icon
          name="chevronRight"
          size={20}
          color={colors.icon}
          style={expanded && styles.chevronOpen}
        />
      </Pressable>
    );
  };

  const choiceChip = (
    key: string,
    label: string,
    selected: boolean,
    onPress: () => void,
  ) => (
    <Pressable
      key={key}
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      onPress={onPress}
      style={[
        styles.offset,
        { backgroundColor: selected ? colors.chipSelected : colors.chip },
      ]}
    >
      <Text
        style={[
          styles.offsetText,
          { color: selected ? colors.chipTextSelected : colors.chipText },
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );

  const offsetChip = (
    key: number | string,
    label: string,
    selected: boolean,
    onPress: () => void,
  ) => (
    <Pressable
      key={key}
      accessibilityRole="radio"
      accessibilityLabel={
        typeof key === "number" ? offsetSentence(key) : t.event.customTime
      }
      accessibilityState={{ checked: selected }}
      onPress={onPress}
      style={[
        styles.offset,
        { backgroundColor: selected ? colors.chipSelected : colors.chip },
      ]}
    >
      <Text
        style={[
          styles.offsetText,
          { color: selected ? colors.chipTextSelected : colors.chipText },
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );

  // The event is ahead, but the chosen reminder time already went by.
  const reminderPassed =
    remind &&
    !repeat &&
    !inPast &&
    when.getTime() - remindBefore * 60_000 <= openedAt;
  const canCreate = title.trim().length > 0 && (!lists || !!list);

  /** Keeps the time when the date changes, and the date when time changes. */
  const merge = (picked: Date, part: "date" | "time") => {
    const next = new Date(when);
    if (part === "date") {
      next.setFullYear(
        picked.getFullYear(),
        picked.getMonth(),
        picked.getDate(),
      );
    } else {
      next.setHours(picked.getHours(), picked.getMinutes(), 0, 0);
    }
    setWhen(next);
  };

  const openAndroidPicker = (mode: "date" | "time") =>
    DateTimePickerAndroid.open({
      value: when,
      mode,
      onValueChange: (_event, date) => merge(date, mode),
    });

  const create = () => {
    if (!canCreate) return;
    onCreate({
      title: title.trim(),
      when,
      remind,
      remindBefore,
      addToCalendar,
      listId,
      repeat,
    });
    onClose();
  };

  const pickerRow = (mode: "date" | "time", icon: IconName, label: string) => (
    <View style={styles.row}>
      <Icon name={icon} size={22} color={colors.icon} />
      {Platform.OS === "web" ? (
        <WebDateInput
          mode={mode}
          value={when}
          onChange={(date) => merge(date, mode)}
          label={mode === "date" ? t.event.date : t.event.time}
        />
      ) : Platform.OS === "ios" ? (
        <DateTimePicker
          value={when}
          mode={mode}
          display="compact"
          onValueChange={(_event, date) => merge(date, mode)}
          accentColor={colors.accent}
          style={styles.iosPicker}
        />
      ) : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${mode === "date" ? t.event.date : t.event.time}: ${label}`}
          onPress={() => openAndroidPicker(mode)}
          style={styles.rowButton}
        >
          <Text style={[styles.rowText, { color: colors.headerText }]}>
            {label}
          </Text>
        </Pressable>
      )}
    </View>
  );

  return (
    <KeyboardAvoidingView style={styles.flex} behavior="padding">
      <Pressable
        accessibilityLabel={t.common.close}
        style={styles.backdrop}
        onPress={onClose}
      >
        <Pressable style={[styles.card, { backgroundColor: colors.header }]}>
          <Text style={[styles.title, { color: colors.headerText }]}>
            {editing ? t.list.editEvent : t.list.createEvent}
          </Text>

          <View style={[styles.field, { borderBottomColor: colors.accent }]}>
            <TextInput
              autoFocus
              accessibilityLabel={t.event.name}
              placeholder={t.event.name}
              placeholderTextColor={colors.subText}
              value={title}
              onChangeText={setTitle}
              maxLength={120}
              returnKeyType="done"
              style={[styles.input, { color: colors.headerText }]}
            />
          </View>

          {lists && (
            <>
              <View style={styles.row}>
                <Icon name="lists" size={22} color={colors.icon} />
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t.event.listLabel(list?.name ?? null)}
                  accessibilityState={{ expanded: pickingList }}
                  onPress={() => setPickingList((open) => !open)}
                  style={[styles.rowButton, styles.listButton]}
                >
                  <Text
                    numberOfLines={1}
                    style={[
                      styles.rowText,
                      styles.grow,
                      { color: list ? colors.headerText : colors.subText },
                    ]}
                  >
                    {list ? `${list.icon} ${list.name}` : t.event.chooseList}
                  </Text>
                  <Icon
                    name="chevronRight"
                    size={20}
                    color={colors.icon}
                    style={pickingList && styles.chevronOpen}
                  />
                </Pressable>
              </View>
              {pickingList && (
                <ScrollView
                  style={[styles.listPicker, { borderColor: colors.divider }]}
                  nestedScrollEnabled
                  keyboardShouldPersistTaps="handled"
                >
                  {lists.length === 0 ? (
                    <Text style={[styles.noLists, { color: colors.subText }]}>
                      {t.event.noLists}
                    </Text>
                  ) : (
                    lists.map((option) => {
                      const selected = option.id === listId;
                      return (
                        <Pressable
                          key={option.id}
                          accessibilityRole="radio"
                          accessibilityState={{ checked: selected }}
                          onPress={() => {
                            setListId(option.id);
                            setPickingList(false);
                          }}
                          style={({ pressed }) => [
                            styles.listOption,
                            pressed && { backgroundColor: colors.pressed },
                          ]}
                        >
                          <Text
                            numberOfLines={1}
                            style={[
                              styles.rowText,
                              styles.grow,
                              { color: colors.headerText },
                            ]}
                          >
                            {option.icon} {option.name}
                          </Text>
                          {selected && (
                            <Icon
                              name="check"
                              size={20}
                              color={colors.accent}
                            />
                          )}
                        </Pressable>
                      );
                    })
                  )}
                </ScrollView>
              )}
            </>
          )}

          {pickerRow("date", "calendar", formatDate.shortDate(when.getTime()))}
          {pickerRow("time", "clock", formatDate.time(when.getTime()))}

          {sectionHeader(
            "repeat",
            "repeat",
            t.event.repeat,
            repeat ? repeatLabel(repeat) : t.event.never,
          )}
          {open === "repeat" && (
            <View
              accessibilityRole="radiogroup"
              accessibilityLabel={t.event.repeat}
              style={styles.offsets}
            >
              {choiceChip("never", t.event.never, !repeat, () => {
                setCustomRepeat(false);
                setRepeat(undefined);
                setOpen(null);
              })}
              {REPEAT_PRESETS.map((preset) =>
                choiceChip(
                  repeatLabel(preset),
                  repeatLabel(preset),
                  !customRepeat && sameRepeat(repeat, preset),
                  () => {
                    setCustomRepeat(false);
                    setRepeat(preset);
                    setOpen(null);
                  },
                ),
              )}
              {choiceChip("custom", t.event.custom, customRepeat, () => {
                setCustomRepeat(true);
                setRepeat((current) => current ?? { every: 3, unit: "day" });
              })}
              {customRepeat && repeat && (
                <View style={styles.customRepeat}>
                  <Text style={[styles.rowText, { color: colors.headerText }]}>
                    {t.event.every}
                  </Text>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={t.event.fewer}
                    disabled={repeat.every <= 1}
                    hitSlop={6}
                    onPress={() =>
                      setRepeat({
                        ...repeat,
                        every: Math.max(repeat.every - 1, 1),
                      })
                    }
                    style={[
                      styles.stepper,
                      { backgroundColor: colors.chip },
                      repeat.every <= 1 && styles.disabled,
                    ]}
                  >
                    <Text
                      style={[styles.stepperText, { color: colors.chipText }]}
                    >
                      −
                    </Text>
                  </Pressable>
                  <Text
                    accessibilityLiveRegion="polite"
                    style={[styles.stepperValue, { color: colors.headerText }]}
                  >
                    {repeat.every}
                  </Text>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={t.event.more}
                    disabled={repeat.every >= 99}
                    hitSlop={6}
                    onPress={() =>
                      setRepeat({
                        ...repeat,
                        every: Math.min(repeat.every + 1, 99),
                      })
                    }
                    style={[
                      styles.stepper,
                      { backgroundColor: colors.chip },
                      repeat.every >= 99 && styles.disabled,
                    ]}
                  >
                    <Text
                      style={[styles.stepperText, { color: colors.chipText }]}
                    >
                      +
                    </Text>
                  </Pressable>
                  <View style={styles.units}>
                    {REPEAT_UNITS.map((unit) =>
                      choiceChip(
                        unit,
                        t.event.unit(unit, repeat.every),
                        repeat.unit === unit,
                        () => setRepeat({ ...repeat, unit }),
                      ),
                    )}
                  </View>
                </View>
              )}
            </View>
          )}
          {inPast && (
            <Text style={[styles.warning, { color: colors.danger }]}>
              {t.event.passed}
            </Text>
          )}
          {reminderPassed && (
            <Text style={[styles.warning, { color: colors.danger }]}>
              {t.event.reminderPassed}
            </Text>
          )}

          {sectionHeader(
            "remind",
            "bell",
            t.event.remindMe,
            !remind
              ? t.event.off
              : remindBefore === 0
                ? offsetLabel(0)
                : t.offsets.before(offsetLabel(remindBefore)),
          )}
          {open === "remind" && (
            <View
              accessibilityRole="radiogroup"
              accessibilityLabel={t.event.whenToRemind}
              style={styles.offsets}
            >
              {choiceChip("off", t.event.off, !remind, () => {
                setRemind(false);
                setOpen(null);
              })}
              {REMINDER_OFFSETS.map((minutes) =>
                offsetChip(
                  minutes,
                  offsetLabel(minutes),
                  remind && !custom && minutes === remindBefore,
                  () => {
                    setRemind(true);
                    setCustom(false);
                    setRemindBefore(minutes);
                    setOpen(null);
                  },
                ),
              )}
              {offsetChip(
                "custom",
                t.event.custom,
                remind && custom,
                openCustom,
              )}
              {remind && custom && Platform.OS === "web" && (
                <View style={styles.webReminderPicker}>
                  <WebDateInput
                    mode="datetime"
                    value={reminderAt}
                    max={when}
                    onChange={setReminderAt}
                    label={t.event.customTime}
                  />
                </View>
              )}
              {remind && custom && Platform.OS === "ios" && (
                <DateTimePicker
                  value={reminderAt}
                  mode="datetime"
                  display="compact"
                  maximumDate={when}
                  onValueChange={(_event, date) => setReminderAt(date)}
                  accentColor={colors.accent}
                  style={styles.iosPicker}
                />
              )}
              {remind && (custom || remindBefore > 0) && (
                <Pressable
                  accessibilityRole="button"
                  accessibilityHint={t.event.changeReminder}
                  disabled={!custom || Platform.OS !== "android"}
                  onPress={openCustom}
                  style={styles.offsetHintRow}
                >
                  <Text style={[styles.offsetHint, { color: colors.subText }]}>
                    {t.event.remindsYou(
                      formatDate.shortDate(reminderAt.getTime()),
                      formatDate.time(reminderAt.getTime()),
                      remindBefore > 0
                        ? lowerFirst(offsetSentence(remindBefore))
                        : t.event.atEvent,
                    )}
                  </Text>
                </Pressable>
              )}
            </View>
          )}
          {Platform.OS !== "web" && (
            <View style={styles.row}>
              <Icon name="calendar" size={22} color={colors.icon} />
              <Text
                style={[
                  styles.rowText,
                  styles.grow,
                  { color: colors.headerText },
                ]}
              >
                {t.event.addToCalendar}
              </Text>
              <ThemedSwitch
                value={addToCalendar}
                onValueChange={setAddToCalendar}
                accessibilityLabel={t.event.addToCalendar}
              />
            </View>
          )}

          <View style={styles.actions}>
            <Pressable accessibilityRole="button" hitSlop={8} onPress={onClose}>
              <Text style={[styles.action, { color: colors.accent }]}>
                {t.common.cancel}
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ disabled: !canCreate }}
              disabled={!canCreate}
              hitSlop={8}
              onPress={create}
            >
              <Text
                style={[
                  styles.action,
                  { color: colors.accent },
                  !canCreate && styles.disabled,
                ]}
              >
                {editing ? t.common.save : t.home.create}
              </Text>
            </Pressable>
          </View>
        </Pressable>
      </Pressable>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  webReminderPicker: { width: "100%", flexDirection: "row" },
  flex: { flex: 1 },
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.45)",
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  card: {
    width: "100%",
    maxWidth: 420,
    borderRadius: 24,
    paddingTop: 22,
    paddingBottom: 16,
    paddingHorizontal: 24,
  },
  title: { fontSize: 20, fontWeight: "500", marginBottom: 12 },
  field: { borderBottomWidth: 2, marginBottom: 8 },
  input: { fontSize: 16, paddingVertical: 8 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
    minHeight: 48,
  },
  rowButton: { flex: 1, paddingVertical: 12 },
  rowText: { fontSize: 16 },
  offsets: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginLeft: 38,
    marginBottom: 8,
  },
  offset: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 14 },
  offsetText: { fontSize: 13, fontWeight: "500" },
  offsetHintRow: { width: "100%" },
  rowValue: { fontSize: 14 },
  customRepeat: {
    width: "100%",
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 8,
    marginTop: 4,
  },
  stepper: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  stepperText: { fontSize: 18, fontWeight: "600" },
  stepperValue: {
    minWidth: 24,
    textAlign: "center",
    fontSize: 16,
    fontWeight: "600",
    fontVariant: ["tabular-nums"],
  },
  units: { width: "100%", flexDirection: "row", flexWrap: "wrap", gap: 8 },
  offsetHint: { fontSize: 13 },
  grow: { flex: 1 },
  iosPicker: { flex: 1, alignItems: "flex-start" },
  warning: { fontSize: 13, marginLeft: 38, marginBottom: 4 },
  listButton: { flexDirection: "row", alignItems: "center", gap: 8 },
  chevronOpen: { transform: [{ rotate: "90deg" }] },
  listPicker: {
    maxHeight: 200,
    marginLeft: 38,
    marginBottom: 8,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 12,
  },
  listOption: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  noLists: { fontSize: 14, padding: 12 },
  actions: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 28,
    paddingTop: 16,
  },
  action: { fontSize: 15, fontWeight: "600" },
  disabled: { opacity: 0.4 },
});
