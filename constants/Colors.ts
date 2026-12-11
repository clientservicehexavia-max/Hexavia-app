const tintColorLight = "#0a7ea4";
const tintColorDark = "#fff";
export const PRIMARY = "#4C5FAB";

export type ThemePreference = "system" | "light" | "dark";
export type ResolvedTheme = "light" | "dark";

export const AppPalette = {
    light: {
        canvas: "#F5F7FB",
        canvasAlt: "#F4F5FA",
        background: "#F3F4F6",
        card: "#FFFFFF",
        surface: "#F5F7FB",
        surfaceAlt: "#F9FAFB",
        border: "#E5E7EB",
        borderSubtle: "#F3F4F6",
        text: "#111827",
        heading: "#0B1534",
        textSecondary: "#6B7280",
        textMuted: "#9CA3AF",
        placeholder: "#9CA3AF",
        primary: "#4C5FAB",
        primaryText: "#4C5FAB",
        primaryTint: "#EEF2FF",
        primaryTintBorder: "#C7D2FE",
        tabBar: "#FFFFFF",
        adminTabBar: "#F3F4F6",
        header: "#FFFFFF",
        icon: "#111827",
        iconMuted: "#6B7280",
    },
    dark: {
        canvas: "#0B1120",
        canvasAlt: "#0B1120",
        background: "#0B1120",
        card: "#151D30",
        surface: "#1D263B",
        surfaceAlt: "#1B2438",
        border: "#27344E",
        borderSubtle: "#1F2A42",
        text: "#F8FAFC",
        heading: "#F8FAFC",
        textSecondary: "#94A3B8",
        textMuted: "#64748B",
        placeholder: "#64748B",
        primary: "#4C5FAB",
        primaryText: "#93A8FF",
        primaryTint: "#1E2949",
        primaryTintBorder: "#334375",
        tabBar: "#111829",
        adminTabBar: "#111829",
        header: "#151D30",
        icon: "#F8FAFC",
        iconMuted: "#94A3B8",
    },
} as const;

export type ThemePalette = {
    [K in keyof typeof AppPalette.light]: string;
};

export function resolveHeaderBackgroundColor(
    backgroundColor: string | undefined,
    isDark: boolean,
): string {
    if (!isDark) return backgroundColor ?? "#FFFFFF";
    if (!backgroundColor) return AppPalette.dark.header;
    const normalized = backgroundColor.trim().toUpperCase();
    if (
        normalized === "#FFF" ||
        normalized === "#FFFFFF" ||
        normalized === "WHITE"
    ) {
        return AppPalette.dark.header;
    }
    if (
        normalized === "#F5F7FB" ||
        normalized === "#F4F5FA" ||
        normalized === "#F3F4F6" ||
        normalized === "#F9FAFB" ||
        normalized === "#F8FAFC"
    ) {
        return AppPalette.dark.canvas;
    }
    return backgroundColor;
}

export const Colors = {
    light: {
        text: "#11181C",
        background: "#fff",
        tint: tintColorLight,
        icon: "#687076",
        tabIconDefault: "#687076",
        tabIconSelected: tintColorLight,
    },
    dark: {
        text: "#ECEDEE",
        background: "#151718",
        tint: tintColorDark,
        icon: "#9BA1A6",
        tabIconDefault: "#9BA1A6",
        tabIconSelected: tintColorDark,
    },
};
