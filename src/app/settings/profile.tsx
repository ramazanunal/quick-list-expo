import { useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  View,
} from "react-native";

import {
  PhotoSheet,
  type PhotoAction,
} from "@/components/settings/photo-sheet";
import {
  Avatar,
  Footnote,
  SettingRow,
  SettingsPage,
} from "@/components/settings/settings-ui";
import { TextInputDialog } from "@/components/settings/text-input-dialog";
import { Icon } from "@/components/ui/icon";
import { useWhatsAppColors } from "@/constants/whatsapp";
import { Alert } from "@/lib/alert";
import { updateDisplayName } from "@/lib/account";
import { useAuth } from "@/lib/auth-provider";
import { useStrings } from "@/lib/i18n";
import {
  pickProfilePhoto,
  removeProfilePhoto,
  resetProfilePhoto,
  useProfilePhoto,
} from "@/lib/profile-photo";

const PHOTO_SIZE = 140;

export default function ProfileScreen() {
  const colors = useWhatsAppColors();
  const { profile, refreshUser } = useAuth();
  const { photo, hasPhoto } = useProfilePhoto();
  const t = useStrings();
  const [editingName, setEditingName] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [savingPhoto, setSavingPhoto] = useState(false);

  const googlePhoto = profile?.photoURL ?? null;
  // Offer Google's photo again once the user replaced or removed it.
  const canUseGoogle = !!googlePhoto && photo !== googlePhoto;

  const saveName = (name: string) => {
    updateDisplayName(name)
      .then(refreshUser)
      .catch((error) => {
        console.warn("Failed to update name", error);
        Alert.alert(t.profile.nameFailed, t.common.tryAgain);
      });
  };

  const onPhotoAction = async (action: PhotoAction) => {
    if (action === "remove") {
      Alert.alert(t.profile.removePhoto, undefined, [
        { text: t.common.cancel, style: "cancel" },
        {
          text: t.common.remove,
          style: "destructive",
          onPress: () => runPhotoChange(removeProfilePhoto),
        },
      ]);
      return;
    }
    if (action === "google") {
      runPhotoChange(resetProfilePhoto);
      return;
    }
    runPhotoChange(() => pickProfilePhoto(action));
  };

  const runPhotoChange = async (change: () => Promise<unknown>) => {
    setSavingPhoto(true);
    try {
      await change();
    } catch (error) {
      console.warn("Profile photo change failed", error);
      Alert.alert(
        t.profile.photoFailed,
        error instanceof Error ? error.message : t.common.tryAgain,
      );
    } finally {
      setSavingPhoto(false);
    }
  };

  return (
    <SettingsPage title={t.profile.title}>
      <View style={styles.photoWrap}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t.profile.changePhoto}
          disabled={savingPhoto}
          onPress={() => setSheetOpen(true)}
        >
          <Avatar photoURL={photo} size={PHOTO_SIZE} />
          {savingPhoto && (
            <View style={styles.photoOverlay}>
              <ActivityIndicator color="#FFFFFF" size="large" />
            </View>
          )}
          <View
            style={[
              styles.cameraBadge,
              {
                backgroundColor: colors.accent,
                borderColor: colors.background,
              },
            ]}
          >
            <Icon name="camera" size={22} color={colors.badgeText} />
          </View>
        </Pressable>
      </View>

      <SettingRow
        icon="person"
        title={t.profile.name}
        subtitle={profile?.displayName || t.profile.notSet}
        trailing={<Icon name="edit" size={20} color={colors.accent} />}
        onPress={() => setEditingName(true)}
      />
      <Footnote>{t.profile.onlyYou}</Footnote>
      <SettingRow
        icon="mail"
        title={t.profile.email}
        subtitle={profile?.email ?? t.account.noEmail}
      />

      <TextInputDialog
        visible={editingName}
        title={t.profile.enterName}
        initialValue={profile?.displayName ?? ""}
        placeholder={t.profile.yourName}
        onSave={saveName}
        onClose={() => setEditingName(false)}
      />
      <PhotoSheet
        visible={sheetOpen}
        canRemove={hasPhoto}
        canUseGoogle={canUseGoogle}
        onSelect={onPhotoAction}
        onClose={() => setSheetOpen(false)}
      />
    </SettingsPage>
  );
}

const styles = StyleSheet.create({
  photoWrap: { alignItems: "center", paddingVertical: 24 },
  photoOverlay: {
    ...StyleSheet.absoluteFill,
    borderRadius: PHOTO_SIZE / 2,
    backgroundColor: "rgba(0, 0, 0, 0.4)",
    alignItems: "center",
    justifyContent: "center",
  },
  cameraBadge: {
    position: "absolute",
    right: 2,
    bottom: 2,
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 3,
    alignItems: "center",
    justifyContent: "center",
  },
});
