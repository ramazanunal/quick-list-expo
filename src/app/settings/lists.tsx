import { useMemo, useState } from "react";

import { OptionDialog, type Option } from "@/components/settings/option-dialog";
import {
  Footnote,
  SectionTitle,
  SettingRow,
  SettingsPage,
} from "@/components/settings/settings-ui";
import { createDateFormatter } from "@/lib/date-format";
import { useDeviceDateSettings } from "@/lib/device-locale";
import { useLanguage, useStrings } from "@/lib/i18n";
import {
  useSettings,
  type DateFormatSetting,
  type TimeFormatSetting,
} from "@/lib/settings-provider";

const DATE_FORMATS: DateFormatSetting[] = [
  "auto",
  "dd/mm/yyyy",
  "mm/dd/yyyy",
  "dd.mm.yyyy",
  "yyyy-mm-dd",
];
const TIME_FORMATS: TimeFormatSetting[] = ["auto", "12h", "24h"];

type Dialog = "date" | "time" | null;

export default function ListsSettingsScreen() {
  const { settings, updateSettings } = useSettings();
  const { region, uses24h } = useDeviceDateSettings();
  const language = useLanguage();
  const t = useStrings();
  const [dialog, setDialog] = useState<Dialog>(null);
  // Read the clock once when the screen opens, not on every render.
  const [now] = useState(() => Date.now());

  // Examples use today's date/time, formatted exactly as each option would.
  const { dateOptions, timeOptions } = useMemo(() => {
    const formatter = (
      dateFormat: DateFormatSetting,
      timeFormat: TimeFormatSetting,
    ) =>
      createDateFormatter({
        region,
        deviceUses24h: uses24h,
        dateFormat,
        timeFormat,
        language,
      });

    const dateOptions: Option<DateFormatSetting>[] = DATE_FORMATS.map(
      (value) => ({
        value,
        label:
          value === "auto" ? t.listsSettings.automatic : value.toUpperCase(),
        description:
          value === "auto"
            ? t.listsSettings.regionFormat(
                formatter(value, "auto").shortDate(now),
              )
            : formatter(value, "auto").shortDate(now),
      }),
    );
    const timeOptions: Option<TimeFormatSetting>[] = TIME_FORMATS.map(
      (value) => ({
        value,
        label:
          value === "auto"
            ? t.listsSettings.automatic
            : value === "12h"
              ? t.listsSettings.hour12
              : t.listsSettings.hour24,
        description:
          value === "auto"
            ? t.listsSettings.phoneSetting(formatter("auto", value).time(now))
            : formatter("auto", value).time(now),
      }),
    );
    return { dateOptions, timeOptions };
  }, [now, region, uses24h, language, t]);

  const currentDate = dateOptions.find((o) => o.value === settings.dateFormat);
  const currentTime = timeOptions.find((o) => o.value === settings.timeFormat);

  return (
    <SettingsPage title={t.settings.lists}>
      <SectionTitle>{t.listsSettings.dateAndTime}</SectionTitle>
      <SettingRow
        icon="calendar"
        title={t.listsSettings.dateFormat}
        subtitle={currentDate?.description}
        onPress={() => setDialog("date")}
      />
      <SettingRow
        icon="clock"
        title={t.listsSettings.timeFormat}
        subtitle={currentTime?.description}
        onPress={() => setDialog("time")}
      />
      <Footnote>{t.listsSettings.footnote}</Footnote>

      <OptionDialog
        visible={dialog === "date"}
        title={t.listsSettings.dateFormat}
        options={dateOptions}
        value={settings.dateFormat}
        onSelect={(dateFormat) => updateSettings({ dateFormat })}
        onClose={() => setDialog(null)}
      />
      <OptionDialog
        visible={dialog === "time"}
        title={t.listsSettings.timeFormat}
        options={timeOptions}
        value={settings.timeFormat}
        onSelect={(timeFormat) => updateSettings({ timeFormat })}
        onClose={() => setDialog(null)}
      />
    </SettingsPage>
  );
}
