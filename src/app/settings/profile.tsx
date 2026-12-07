import { useState } from "react";
import {
  ActivityIndicator,
  Alert,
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
import { updateDisplayName } from "@/lib/account";
import { useAuth } from "@/lib/auth-provider";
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
        Alert.alert("Couldn't change your name", "Please try again.");
      });
  };

  const onPhotoAction = async (action: PhotoAction) => {
    if (action === "remove") {
      Alert.alert("Remove profile photo?", undefined, [
        { text: "Cancel", style: "cancel" },
        {
          text: "Remove",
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
        "Couldn't update photo",
        error instanceof Error ? error.message : "Please try again.",
      );
    } finally {
      setSavingPhoto(false);
    }
  };

  return (
    <SettingsPage title="Profile">
      <View style={styles.photoWrap}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Change profile photo"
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
        title="Name"
        subtitle={profile?.displayName || "Not set"}
        trailing={<Icon name="edit" size={20} color={colors.accent} />}
        onPress={() => setEditingName(true)}
      />
      <Footnote>
        Your name and photo are only shown to you, on this page and in Settings.
      </Footnote>
      <SettingRow
        icon="mail"
        title="Email"
        subtitle={profile?.email ?? "No email"}
      />

      <TextInputDialog
        visible={editingName}
        title="Enter your name"
        initialValue={profile?.displayName ?? ""}
        placeholder="Your name"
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
