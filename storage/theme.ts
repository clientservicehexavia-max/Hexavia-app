import AsyncStorage from "@react-native-async-storage/async-storage";
import type { ThemePreference } from "@/constants/Colors";

const THEME_PREFERENCE_KEY = "@hexavia/theme-preference";

export async function getSavedThemePreference(): Promise<ThemePreference> {
    try {
        const stored = await AsyncStorage.getItem(THEME_PREFERENCE_KEY);
        if (stored === "system" || stored === "light" || stored === "dark") {
            return stored;
        }
    } catch {
        // Ignore storage read errors and fall back to system appearance
    }
    return "system";
}

export async function saveThemePreference(
    preference: ThemePreference,
): Promise<void> {
    try {
        await AsyncStorage.setItem(THEME_PREFERENCE_KEY, preference);
    } catch {
        // Ignore storage write errors
    }
}

