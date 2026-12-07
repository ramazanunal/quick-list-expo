import { deleteField, doc, onSnapshot, setDoc } from "firebase/firestore";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import * as ImagePicker from "expo-image-picker";
import { useEffect, useState } from "react";

import { useAuth } from "@/lib/auth-provider";
import { db } from "@/lib/firebase";
import { auth } from "@/lib/firebase-auth";

/** Side of the square photo we keep, in pixels. */
const PHOTO_SIZE = 400;

/**
 * The photo is stored as a small JPEG data URI on the user's document
 * (users/{uid}.photo), so it syncs everywhere without Firebase Storage.
 * - a string: the user's own photo
 * - null: the user removed their photo (don't fall back to Google's)
 * - missing: never set; use the photo from the sign-in provider, if any
 */
type StoredPhoto = string | null | undefined;

/** The photo to show for the signed-in user, or null for none. */
export function useProfilePhoto() {
  const { user, profile } = useAuth();
  const uid = user?.uid;
  const [stored, setStored] = useState<StoredPhoto>(undefined);

  useEffect(() => {
    if (!uid) return;
    return onSnapshot(
      doc(db, "users", uid),
      (snap) => setStored(snap.data()?.photo as StoredPhoto),
      (error) => console.warn("Failed to load profile photo", error),
    );
  }, [uid]);

  return {
    photo: stored === undefined ? (profile?.photoURL ?? null) : stored,
    /** True when the user picked their own photo (it can be removed). */
    isCustom: typeof stored === "string",
    /** True when there is any photo to remove (own or Google's). */
    hasPhoto: stored === undefined ? !!profile?.photoURL : stored !== null,
  };
}

export type PhotoSource = "camera" | "library";

/**
 * Lets the user take or choose a photo, cropped to a square, and saves it.
 * Resolves false if they cancelled; throws if permission was refused.
 */
export async function pickProfilePhoto(source: PhotoSource): Promise<boolean> {
  const options: ImagePicker.ImagePickerOptions = {
    mediaTypes: ["images"],
    allowsEditing: true,
    aspect: [1, 1],
    quality: 1,
  };

  let result: ImagePicker.ImagePickerResult;
  if (source === "camera") {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      throw new Error(
        "Quick List needs access to your camera. You can allow it in your phone's settings.",
      );
    }
    result = await ImagePicker.launchCameraAsync({
      ...options,
      cameraType: ImagePicker.CameraType.front,
    });
  } else {
    result = await ImagePicker.launchImageLibraryAsync(options);
  }
  if (result.canceled) return false;

  const asset = result.assets[0];
  // The picker crops to a square on both platforms; crop again in case it
  // didn't (e.g. on web), so the photo is never stretched.
  const side = Math.min(asset.width, asset.height);
  const context = ImageManipulator.manipulate(asset.uri);
  if (side > 0 && asset.width !== asset.height) {
    context.crop({
      originX: (asset.width - side) / 2,
      originY: (asset.height - side) / 2,
      width: side,
      height: side,
    });
  }
  const image = await context
    .resize({ width: PHOTO_SIZE, height: PHOTO_SIZE })
    .renderAsync();
  const saved = await image.saveAsync({
    format: SaveFormat.JPEG,
    compress: 0.7,
    base64: true,
  });
  if (!saved.base64) throw new Error("Couldn't read the photo.");

  await savePhoto(`data:image/jpeg;base64,${saved.base64}`);
  return true;
}

/** Removes the photo; the user then has no photo at all, like WhatsApp. */
export async function removeProfilePhoto() {
  await savePhoto(null);
}

/** Goes back to the photo from the sign-in provider (e.g. Google). */
export async function resetProfilePhoto() {
  await savePhoto(deleteField());
}

async function savePhoto(
  photo: string | null | ReturnType<typeof deleteField>,
) {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error("Not signed in");
  await setDoc(doc(db, "users", uid), { photo }, { merge: true });
}
