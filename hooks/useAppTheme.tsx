import {
    AppPalette,
    type ResolvedTheme,
    type ThemePalette,
    type ThemePreference,
} from "@/constants/Colors";
import { getSavedThemePreference, saveThemePreference } from "@/storage/theme";
import * as SystemUI from "expo-system-ui";
import { useColorScheme } from "nativewind";
import React, {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useMemo,
    useState,
} from "react";

type ThemeContextValue = {
    preference: ThemePreference;
    resolvedScheme: ResolvedTheme;
    isDark: boolean;
    colors: ThemePalette;
    setPreference: (preference: ThemePreference) => void;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
    const { colorScheme, setColorScheme } = useColorScheme();
    const [preference, setPreferenceState] = useState<ThemePreference>("system");

    useEffect(() => {
        let mounted = true;
        void getSavedThemePreference().then((saved) => {
            if (!mounted) return;
            setPreferenceState(saved);
            setColorScheme(saved);
        });
        return () => {
            mounted = false;
        };
    }, [setColorScheme]);

    const setPreference = useCallback(
        (next: ThemePreference) => {
            setPreferenceState(next);
            setColorScheme(next);
            void saveThemePreference(next);
        },
        [setColorScheme],
    );

    const resolvedScheme: ResolvedTheme =
        colorScheme === "dark" ? "dark" : "light";
    const isDark = resolvedScheme === "dark";
    const colors = AppPalette[resolvedScheme];

    useEffect(() => {
        void SystemUI.setBackgroundColorAsync(colors.canvas).catch(() => {});
    }, [colors.canvas]);

    const value = useMemo<ThemeContextValue>(
        () => ({
            preference,
            resolvedScheme,
            isDark,
            colors,
            setPreference,
        }),
        [preference, resolvedScheme, isDark, colors, setPreference],
    );

    return (
        <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
    );
}

export function useAppTheme(): ThemeContextValue {
    const ctx = useContext(ThemeContext);
    const { colorScheme, setColorScheme } = useColorScheme();
    const fallbackScheme: ResolvedTheme =
        colorScheme === "dark" ? "dark" : "light";

    if (ctx) return ctx;

    return {
        preference: "system",
        resolvedScheme: fallbackScheme,
        isDark: fallbackScheme === "dark",
        colors: AppPalette[fallbackScheme],
        setPreference: (next) => {
            setColorScheme(next);
            void saveThemePreference(next);
        },
    };
}

