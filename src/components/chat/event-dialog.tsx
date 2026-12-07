import DateTimePicker, {
  DateTimePickerAndroid,
  type DateTimePickerEvent,
} from "@react-native-community/datetimepicker";
import { useState } from "react";
import {
  KeyboardAvoidingView,
  Modal,
  ScrollView,
  Platform,
  Pressable,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from "react-native";

import { Icon, type IconName } from "@/components/ui/icon";
import { useWhatsAppColors } from "@/constants/whatsapp";
import type { TodoList } from "@/data/todo-lists";
import { startOfDay, useDateFormatter } from "@/lib/date-format";

export type NewEvent = {
  title: string;
  when: Date;
  remind: boolean;
  addToCalendar: boolean;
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
  onCreate: (event: NewEvent) => void;
  onClose: () => void;
};

/** WhatsApp-style "Create event" dialog: name, date, time and options. */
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
  onCreate,
  onClose,
}: EventDialogProps) {
  const colors = useWhatsAppColors();
  const formatDate = useDateFormatter();
  const [title, setTitle] = useState("");
  const [when, setWhen] = useState(() => defaultStart(initialDay));
  const [listId, setListId] = useState(initialListId ?? lists?.[0]?.id);
  const [pickingList, setPickingList] = useState(false);
  const list = lists?.find((l) => l.id === listId);
  const [remind, setRemind] = useState(true);
  const [addToCalendar, setAddToCalendar] = useState(false);

  // Time the dialog opened; close enough for the "already passed" hint.
  const [openedAt] = useState(() => Date.now());
  const inPast = when.getTime() <= openedAt;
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
      onChange: (event: DateTimePickerEvent, date?: Date) => {
        if (event.type === "set" && date) merge(date, mode);
      },
    });

  const create = () => {
    if (!canCreate) return;
    onCreate({ title: title.trim(), when, remind, addToCalendar, listId });
    onClose();
  };

  const pickerRow = (mode: "date" | "time", icon: IconName, label: string) => (
    <View style={styles.row}>
      <Icon name={icon} size={22} color={colors.subText} />
      {Platform.OS === "ios" ? (
        <DateTimePicker
          value={when}
          mode={mode}
          display="compact"
          onChange={(_event, date) => date && merge(date, mode)}
          accentColor={colors.accent}
          style={styles.iosPicker}
        />
      ) : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${mode === "date" ? "Date" : "Time"}: ${label}`}
          disabled={Platform.OS === "web"}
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
        accessibilityLabel="Close"
        style={styles.backdrop}
        onPress={onClose}
      >
        <Pressable style={[styles.card, { backgroundColor: colors.header }]}>
          <Text style={[styles.title, { color: colors.headerText }]}>
            Create event
          </Text>

          <View style={[styles.field, { borderBottomColor: colors.accent }]}>
            <TextInput
              autoFocus
              accessibilityLabel="Event name"
              placeholder="Event name"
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
                <Icon name="lists" size={22} color={colors.subText} />
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`List: ${list?.name ?? "none"}`}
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
                    {list ? `${list.icon} ${list.name}` : "Choose a list"}
                  </Text>
                  <Icon
                    name="chevronRight"
                    size={20}
                    color={colors.subText}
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
                      No lists yet. Create one on the home screen first.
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
          {inPast && (
            <Text style={[styles.warning, { color: colors.danger }]}>
              This time has already passed, so there will be no reminder.
            </Text>
          )}

          <View style={styles.row}>
            <Icon name="bell" size={22} color={colors.subText} />
            <Text
              style={[
                styles.rowText,
                styles.grow,
                { color: colors.headerText },
              ]}
            >
              Remind me
            </Text>
            <Switch
              value={remind}
              onValueChange={setRemind}
              trackColor={{ true: colors.accent }}
              accessibilityLabel="Remind me"
            />
          </View>
          {Platform.OS !== "web" && (
            <View style={styles.row}>
              <Icon name="calendar" size={22} color={colors.subText} />
              <Text
                style={[
                  styles.rowText,
                  styles.grow,
                  { color: colors.headerText },
                ]}
              >
                Add to phone calendar
              </Text>
              <Switch
                value={addToCalendar}
                onValueChange={setAddToCalendar}
                trackColor={{ true: colors.accent }}
                accessibilityLabel="Add to phone calendar"
              />
            </View>
          )}

          <View style={styles.actions}>
            <Pressable accessibilityRole="button" hitSlop={8} onPress={onClose}>
              <Text style={[styles.action, { color: colors.accent }]}>
                Cancel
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
                Create
              </Text>
            </Pressable>
          </View>
        </Pressable>
      </Pressable>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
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
