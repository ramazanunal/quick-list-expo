import {
  Divider,
  SectionTitle,
  SettingRow,
  SettingsPage,
} from "@/components/settings/settings-ui";
import { appVersion } from "@/lib/app-info";

const TIPS = [
  {
    title: "Create a list",
    text: "Tap the + button on the home screen. Pick an emoji, a color and a group.",
  },
  {
    title: "Add items",
    text: "Open a list and type in the box at the bottom, like sending a message.",
  },
  {
    title: "Tick items off",
    text: "Tap an item to mark it done. Tap it again to undo.",
  },
  {
    title: "Select and delete",
    text: "Long-press a list or an item to select it, then tap more to select several. Tap the trash icon to delete.",
  },
  {
    title: "Groups",
    text: "Use the tabs above your lists to filter by group. Long-press a group to rename or delete it.",
  },
  {
    title: "Links",
    text: "Paste a link into an item and Quick List shows a preview of the page.",
  },
];

export default function HelpScreen() {
  return (
    <SettingsPage title="Help">
      <SectionTitle>How to use Quick List</SectionTitle>
      {TIPS.map((tip) => (
        <SettingRow
          key={tip.title}
          icon="tip"
          title={tip.title}
          subtitle={tip.text}
        />
      ))}

      <Divider />

      <SectionTitle>App info</SectionTitle>
      <SettingRow icon="info" title="Version" subtitle={appVersion} />
      <SettingRow
        icon="lock"
        title="Your data"
        subtitle="Your lists are stored in your account and sync to every device you sign in on. Only you can see them."
      />
    </SettingsPage>
  );
}
