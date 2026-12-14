import { router } from "expo-router";

import {
  Divider,
  SectionTitle,
  SettingRow,
  SettingsPage,
} from "@/components/settings/settings-ui";
import { appVersion } from "@/lib/app-info";
import { useStrings } from "@/lib/i18n";

export default function HelpScreen() {
  const t = useStrings();
  return (
    <SettingsPage title={t.help.title}>
      <SectionTitle>{t.help.howTo}</SectionTitle>
      {t.help.tips.map((tip) => (
        <SettingRow
          key={tip.title}
          icon="tip"
          title={tip.title}
          subtitle={tip.text}
        />
      ))}

      <Divider />

      <SectionTitle>{t.help.feedback}</SectionTitle>
      <SettingRow
        icon="feedback"
        title={t.help.sendFeedback}
        subtitle={t.help.sendFeedbackHint}
        onPress={() =>
          router.push({
            pathname: "/settings/feedback",
            params: { kind: "idea" },
          })
        }
      />
      <SettingRow
        icon="bug"
        title={t.help.reportProblem}
        subtitle={t.help.reportProblemHint}
        onPress={() =>
          router.push({
            pathname: "/settings/feedback",
            params: { kind: "problem" },
          })
        }
      />

      <Divider />

      <SectionTitle>{t.help.appInfo}</SectionTitle>
      <SettingRow icon="info" title={t.help.version} subtitle={appVersion} />
      <SettingRow
        icon="lock"
        title={t.help.yourData}
        subtitle={t.help.yourDataText}
      />
    </SettingsPage>
  );
}
