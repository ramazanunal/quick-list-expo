import { requireOptionalNativeModule } from "expo";

export type DeviceSound = { uri: string; title: string };

type AlarmSoundModule = {
  getDefaultAlarm(): Promise<DeviceSound | null>;
  pickSound(currentUri: string | null): Promise<DeviceSound | null>;
  createChannel(
    id: string,
    name: string,
    soundUri: string,
    vibrate: boolean,
  ): Promise<null>;
  play(soundUri: string): void;
  stop(): void;
};

/**
 * Android only, and only in builds that include this module (not Expo Go
 * or older builds): null elsewhere, so callers can hide the feature.
 */
export const AlarmSound =
  requireOptionalNativeModule<AlarmSoundModule>("AlarmSound");
