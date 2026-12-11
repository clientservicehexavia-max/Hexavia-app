import type { ThemePreference } from "@/constants/Colors";
import { useAppTheme } from "@/hooks/useAppTheme";
import { Check, MonitorSmartphone, Moon, Sun } from "lucide-react-native";
import React from "react";
import { Pressable, Text, View } from "react-native";

const OPTIONS: Array<{
    key: ThemePreference;
    label: string;
    subtitle: string;
}> = [
    { key: "system", label: "System", subtitle: "Auto" },
    { key: "light", label: "Light", subtitle: "Bright" },
    { key: "dark", label: "Dark", subtitle: "Slate" },
];

function MiniCardPreview({
    variant,
}: {
    variant: ThemePreference;
}) {
    if (variant === "system") {
        return (
            <View className="h-14 w-full overflow-hidden rounded-xl border border-gray-200/80 dark:border-[#27344E] flex-row">
                {/* Light half */}
                <View className="flex-1 bg-[#F5F7FB] p-1.5 justify-between">
                    <View className="h-2 w-4 rounded-full bg-[#4C5FAB]" />
                    <View className="rounded-md bg-white p-1 border border-gray-200/70 gap-1">
                        <View className="h-1 w-full rounded-full bg-gray-300" />
                        <View className="h-1 w-2/3 rounded-full bg-gray-200" />
                    </View>
                </View>
                {/* Dark half */}
                <View className="flex-1 bg-[#0B1120] p-1.5 justify-between">
                    <View className="h-2 w-4 rounded-full bg-[#93A8FF]" />
                    <View className="rounded-md bg-[#151D30] p-1 border border-[#243049] gap-1">
                        <View className="h-1 w-full rounded-full bg-slate-500" />
                        <View className="h-1 w-2/3 rounded-full bg-slate-700" />
                    </View>
                </View>
            </View>
        );
    }

    const darkPreview = variant === "dark";
    return (
        <View
            className={`h-14 w-full overflow-hidden rounded-xl border p-2 justify-between ${
                darkPreview
                    ? "bg-[#0B1120] border-[#27344E]"
                    : "bg-[#F5F7FB] border-gray-200/80"
            }`}
        >
            <View className="flex-row items-center justify-between">
                <View
                    className={`h-2 w-6 rounded-full ${
                        darkPreview ? "bg-[#93A8FF]" : "bg-[#4C5FAB]"
                    }`}
                />
                <View
                    className={`h-2 w-2 rounded-full ${
                        darkPreview ? "bg-emerald-400" : "bg-emerald-500"
                    }`}
                />
            </View>
            <View
                className={`rounded-lg p-1.5 border gap-1 ${
                    darkPreview
                        ? "bg-[#151D30] border-[#243049]"
                        : "bg-white border-gray-200/70"
                }`}
            >
                <View
                    className={`h-1.5 w-3/4 rounded-full ${
                        darkPreview ? "bg-slate-400" : "bg-gray-300"
                    }`}
                />
                <View
                    className={`h-1 w-1/2 rounded-full ${
                        darkPreview ? "bg-slate-600" : "bg-gray-200"
                    }`}
                />
            </View>
        </View>
    );
}

export default function ThemeModeSelector({
    className = "mx-4 mt-3.5",
}: {
    className?: string;
}) {
    const { preference, setPreference, isDark, colors } = useAppTheme();

    const activeMeta =
        preference === "system"
            ? `Matches device (${isDark ? "Dark" : "Light"})`
            : preference === "dark"
              ? "Cool slate-navy dark"
              : "Crisp light surface";

    return (
        <View
            className={`${className} rounded-[24px] border border-gray-100 dark:border-[#243049] bg-white dark:bg-[#151D30] p-4`}
        >
            <View className="mb-3.5 flex-row items-center justify-between">
                <View className="flex-row items-center gap-2.5">
                    <View className="h-9 w-9 items-center justify-center rounded-xl bg-[#EEF2FF] dark:bg-[#1E2949]">
                        {preference === "system" ? (
                            <MonitorSmartphone
                                size={17}
                                color={colors.primary}
                            />
                        ) : isDark ? (
                            <Moon size={17} color={colors.primary} />
                        ) : (
                            <Sun size={17} color={colors.primary} />
                        )}
                    </View>
                    <View>
                        <Text className="font-kumbhBold text-[14px] text-[#111827] dark:text-slate-50">
                            Appearance
                        </Text>
                        <Text className="font-kumbh text-[11px] text-[#6B7280] dark:text-slate-400">
                            {activeMeta}
                        </Text>
                    </View>
                </View>
            </View>

            <View className="flex-row gap-2.5">
                {OPTIONS.map((item) => {
                    const active = preference === item.key;
                    return (
                        <Pressable
                            key={item.key}
                            onPress={() => setPreference(item.key)}
                            accessibilityRole="radio"
                            accessibilityState={{ selected: active }}
                            className={`flex-1 rounded-2xl border p-2 active:opacity-85 ${
                                active
                                    ? "border-[#4C5FAB] dark:border-[#93A8FF] bg-[#EEF2FF]/70 dark:bg-[#1E2949]"
                                    : "border-gray-200 dark:border-[#243049] bg-[#F9FAFB] dark:bg-[#1D263B]/60"
                            }`}
                        >
                            <MiniCardPreview variant={item.key} />

                            <View className="mt-2 flex-row items-center justify-between px-0.5">
                                <Text
                                    className={`font-kumbhBold text-[12px] ${
                                        active
                                            ? "text-[#4C5FAB] dark:text-[#93A8FF]"
                                            : "text-[#374151] dark:text-slate-200"
                                    }`}
                                >
                                    {item.label}
                                </Text>
                                <View
                                    className={`h-4 w-4 items-center justify-center rounded-full border ${
                                        active
                                            ? "border-[#4C5FAB] dark:border-[#93A8FF] bg-[#4C5FAB] dark:bg-[#93A8FF]"
                                            : "border-gray-300 dark:border-slate-600 bg-transparent"
                                    }`}
                                >
                                    {active ? (
                                        <Check
                                            size={10}
                                            color={isDark ? "#0B1120" : "#FFFFFF"}
                                            strokeWidth={3}
                                        />
                                    ) : null}
                                </View>
                            </View>
                        </Pressable>
                    );
                })}
            </View>
        </View>
    );
}
