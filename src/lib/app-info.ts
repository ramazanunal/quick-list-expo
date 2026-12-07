import Constants from "expo-constants";

/** Version from app.json, e.g. "1.0.0". */
export const appVersion = Constants.expoConfig?.version ?? "unknown";
