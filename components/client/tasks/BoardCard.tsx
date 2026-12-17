import { CalendarDays } from "lucide-react-native";
import React, { useMemo } from "react";
import { Pressable, Text, View, type ViewStyle } from "react-native";

type Props = {
    project: string;
    title: string;
    description?: string | null;
    statusLabel: string;
    assignees?: string[];
    dueDateLabel?: string | null;
    isOverdue?: boolean;

    /** Background color for the card (e.g., STATUS_BGS[status].bgColor) */
    cardBg?: string;

    /** Optional overrides for the status pill */
    pillBg?: string;
    pillText?: string;

    /** Optional press handler */
    onPress?: () => void;
};

function luminance(hex: string): number {
    const h = hex?.replace("#", "") || "";
    if (h.length !== 6) return 1; // treat invalid as light
    const r = parseInt(h.slice(0, 2), 16) / 255;
    const g = parseInt(h.slice(2, 4), 16) / 255;
    const b = parseInt(h.slice(4, 6), 16) / 255;
    const toLin = (v: number) =>
        v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    return 0.2126 * toLin(r) + 0.7152 * toLin(g) + 0.0722 * toLin(b);
}

function isDark(hex?: string) {
    try {
        return luminance(hex || "") < 0.5;
    } catch {
        return false;
    }
}

export default function BoardCard({
    project,
    title,
    description,
    statusLabel,
    assignees,
    dueDateLabel,
    isOverdue = false,
    cardBg = "#7380BD",
    pillBg,
    pillText,
    onPress,
}: Props) {
    // Validate color; if invalid, make it obvious
    const validHex6 = /^#([A-Fa-f0-9]{6})$/;
    const resolvedBg = validHex6.test(cardBg) ? cardBg : "#FF00FF";

    const dark = useMemo(() => isDark(resolvedBg), [resolvedBg]);

    // Auto text colors for contrast
    const titleColor = dark ? "#FFFFFF" : "#111827";
    const subColor = dark ? "rgba(255,255,255,0.82)" : "#4B5563";
    const hairline = dark ? "rgba(255,255,255,0.24)" : "rgba(17,24,39,0.08)";
    const surface = dark ? "rgba(255,255,255,0.12)" : "rgba(255,255,255,0.76)";
    const borderColor = dark ? "rgba(255,255,255,0.18)" : "rgba(17,24,39,0.08)";

    // Auto pill colors (override-able)
    const autoPillBg = dark ? "rgba(255,255,255,0.18)" : "#FFFFFF";
    const autoPillText = dark ? "#FFFFFF" : "#111827";
    const chipBg = pillBg || autoPillBg;
    const chipText = pillText || autoPillText;

    const Container: any = onPress ? Pressable : View;

    return (
        <Container
            className="mx-4 mt-2 rounded-xl p-3 border"
            android_ripple={
                onPress
                    ? { color: dark ? "#ffffff24" : "#11182712" }
                    : undefined
            }
            style={
                {
                    backgroundColor: resolvedBg,
                    borderColor,
                    shadowColor: "#111827",
                    shadowOpacity: 0.1,
                    shadowRadius: 14,
                    shadowOffset: { width: 0, height: 8 },
                    elevation: 3,
                } as ViewStyle
            }
            {...(onPress ? { onPress } : {})}
        >
            <View className="flex-row justify-between items-center gap-3">
                <Text
                    className="font-kumbhBold text-[16px] leading-7 flex-1"
                    style={{ color: titleColor }}
                    numberOfLines={1}
                >
                    {title}
                </Text>
                <Text
                    className="font-kumbhBold text-[13px] uppercase"
                    style={{ color: titleColor }}
                    numberOfLines={1}
                >
                    {project}
                </Text>
            </View>

            <View
                className="h-[1px] my-[1px]"
                style={{ backgroundColor: hairline }}
            />

            {!!description && (
                <Text
                    className="font-kumbh mt-1 leading-5"
                    style={{ color: subColor }}
                    numberOfLines={3}
                >
                    {description}
                </Text>
            )}

            {!!assignees?.length && (
                <View className="mt-1 flex-row flex-wrap" style={{ gap: 6 }}>
                    {assignees.map((assignee) => (
                        <View
                            key={assignee}
                            className="px-2.5 py-1 rounded-full border"
                            style={{
                                borderColor: hairline,
                                backgroundColor: surface,
                            }}
                        >
                            <Text
                                className="font-kumbh text-[11px]"
                                style={{ color: subColor }}
                                numberOfLines={1}
                            >
                                {assignee}
                            </Text>
                        </View>
                    ))}
                </View>
            )}

            <View
                className="mt-2 flex-row flex-wrap items-center"
                style={{ gap: 6 }}
            >
                <View
                    className="px-3.5 py-1.5 rounded-full"
                    style={{
                        backgroundColor: chipBg,
                        borderWidth: 1,
                        borderColor: hairline,
                    }}
                >
                    <Text
                        className="text-[12px] font-kumbhBold"
                        style={{ color: chipText }}
                    >
                        {statusLabel}
                    </Text>
                </View>

                {dueDateLabel ? (
                    <View
                        className="flex-row items-center px-3 py-1.5 rounded-full"
                        style={{
                            gap: 5,
                            backgroundColor: isOverdue ? "#FEE2E2" : surface,
                            borderWidth: 1,
                            borderColor: isOverdue ? "#FCA5A5" : hairline,
                        }}
                    >
                        <CalendarDays
                            size={12}
                            color={isOverdue ? "#B91C1C" : titleColor}
                        />
                        <Text
                            className="text-[11px] font-kumbhBold"
                            style={{
                                color: isOverdue ? "#B91C1C" : titleColor,
                            }}
                        >
                            {isOverdue
                                ? `Overdue • ${dueDateLabel}`
                                : `Due ${dueDateLabel}`}
                        </Text>
                    </View>
                ) : null}
            </View>
        </Container>
    );
}
