import { useAppTheme } from "@/hooks/useAppTheme";
import { CheckCircle2, Circle } from "lucide-react-native";
import React, { useMemo } from "react";
import { Pressable, Text, View, type ViewStyle } from "react-native";

type Props = {
    project: string;
    title: string;
    description?: string | null;
    statusLabel: string;
    assignees?: string[];

    /** Accent color for the status bar & badge (e.g., STATUS_META[status].bgColor) */
    cardBg?: string;

    /** Optional overrides for the status pill */
    pillBg?: string;
    pillText?: string;

    /** Selection mode support */
    selected?: boolean;
    selectionMode?: boolean;

    /** Optional press handlers */
    onPress?: () => void;
    onLongPress?: () => void;
};

const VALID_HEX6 = /^#([A-Fa-f0-9]{6})$/;

function hexWithAlpha(hex: string, alphaHex: string) {
    if (!VALID_HEX6.test(hex)) return undefined;
    return `${hex}${alphaHex}`;
}

export default function BoardCard({
    project,
    title,
    description,
    statusLabel,
    assignees,
    cardBg = "#4C5FAB",
    pillBg,
    pillText,
    selected = false,
    selectionMode = false,
    onPress,
    onLongPress,
}: Props) {
    const { isDark, colors } = useAppTheme();

    const accentColor = VALID_HEX6.test(cardBg) ? cardBg : "#4C5FAB";

    const chipBg = useMemo(
        () =>
            pillBg ||
            hexWithAlpha(accentColor, isDark ? "2B" : "1A") ||
            colors.primaryTint,
        [pillBg, accentColor, isDark, colors.primaryTint],
    );
    const chipText = pillText || accentColor;

    const Container: any = onPress || onLongPress ? Pressable : View;

    return (
        <Container
            className={`mx-4 mb-3 rounded-[22px] border p-4 flex-row items-stretch ${
                selected
                    ? "bg-[#EEF2FF] dark:bg-[#1E2949] border-primary dark:border-[#93A8FF]"
                    : "bg-white dark:bg-[#151D30] border-gray-100 dark:border-[#243049]"
            }`}
            android_ripple={
                onPress || onLongPress
                    ? { color: isDark ? "#ffffff18" : "#1118270D" }
                    : undefined
            }
            style={
                !isDark
                    ? ({
                          shadowColor: "#0F172A",
                          shadowOpacity: 0.04,
                          shadowRadius: 12,
                          shadowOffset: { width: 0, height: 4 },
                          elevation: 2,
                      } as ViewStyle)
                    : undefined
            }
            {...(onPress ? { onPress } : {})}
            {...(onLongPress ? { onLongPress } : {})}
        >
            {/* Left Status Accent Bar */}
            <View
                className="w-1.5 rounded-full mr-3.5"
                style={{ backgroundColor: accentColor }}
            />

            <View className="flex-1">
                {/* Header Row: Title + Project Tag / Selection */}
                <View className="flex-row items-start justify-between gap-2.5">
                    <Text
                        className="flex-1 font-kumbhBold text-[15px] leading-[22px] text-[#111827] dark:text-slate-50"
                        numberOfLines={2}
                    >
                        {title}
                    </Text>

                    <View className="flex-row items-center gap-2">
                        {!!project && project !== "—" && (
                            <View className="px-2.5 py-1 rounded-full bg-[#F5F7FB] dark:bg-[#1D263B] border border-gray-200/80 dark:border-[#27344E]">
                                <Text
                                    className="font-kumbhBold text-[10px] uppercase tracking-wide text-[#4B5563] dark:text-slate-300"
                                    numberOfLines={1}
                                >
                                    {project}
                                </Text>
                            </View>
                        )}
                        {selectionMode ? (
                            selected ? (
                                <CheckCircle2
                                    size={22}
                                    color={colors.primaryText}
                                />
                            ) : (
                                <Circle size={22} color={colors.textMuted} />
                            )
                        ) : null}
                    </View>
                </View>

                {/* Description */}
                {!!description && (
                    <Text
                        className="font-kumbh mt-1.5 leading-5 text-[13px] text-[#6B7280] dark:text-slate-400"
                        numberOfLines={3}
                    >
                        {description}
                    </Text>
                )}

                {/* Footer Row: Status Pill + Assignees */}
                <View className="mt-3 flex-row items-center justify-between flex-wrap gap-2">
                    <View
                        className="flex-row items-center px-3 py-1 rounded-full"
                        style={{ backgroundColor: chipBg }}
                    >
                        <View
                            className="w-1.5 h-1.5 rounded-full mr-1.5"
                            style={{ backgroundColor: chipText }}
                        />
                        <Text
                            className="text-[11px] font-kumbhBold"
                            style={{ color: chipText }}
                        >
                            {statusLabel}
                        </Text>
                    </View>

                    {!!assignees?.length && (
                        <View className="flex-row flex-wrap items-center gap-1.5">
                            {assignees.slice(0, 3).map((assignee) => (
                                <View
                                    key={assignee}
                                    className="flex-row items-center px-2.5 py-1 rounded-full bg-[#F5F7FB] dark:bg-[#1D263B] border border-gray-200/80 dark:border-[#27344E]"
                                >
                                    <View className="w-4 h-4 rounded-full bg-[#4C5FAB]/15 dark:bg-[#93A8FF]/20 items-center justify-center mr-1.5">
                                        <Text className="font-kumbhBold text-[9px] text-[#4C5FAB] dark:text-[#93A8FF]">
                                            {assignee.trim().charAt(0).toUpperCase()}
                                        </Text>
                                    </View>
                                    <Text
                                        className="font-kumbh text-[11px] text-[#374151] dark:text-slate-300"
                                        numberOfLines={1}
                                    >
                                        {assignee}
                                    </Text>
                                </View>
                            ))}
                            {assignees.length > 3 && (
                                <View className="px-2 py-1 rounded-full bg-[#F5F7FB] dark:bg-[#1D263B] border border-gray-200/80 dark:border-[#27344E]">
                                    <Text className="font-kumbhBold text-[10px] text-[#6B7280] dark:text-slate-300">
                                        +{assignees.length - 3}
                                    </Text>
                                </View>
                            )}
                        </View>
                    )}
                </View>
            </View>
        </Container>
    );
}
