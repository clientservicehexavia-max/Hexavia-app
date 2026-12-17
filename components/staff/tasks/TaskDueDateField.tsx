import {
    dueDateInputFromDate,
    dueDatePickerDate,
    formatTaskDueDate,
    isTaskOverdue,
} from "@/utils/taskDueDate";
import DateTimePicker from "@react-native-community/datetimepicker";
import { CalendarDays, X } from "lucide-react-native";
import React, { useState } from "react";
import { Platform, Pressable, Text, View } from "react-native";

type Props = {
    value: string;
    onChange: (nextYmd: string) => void;
    status?: string;
    minimumDate?: Date;
    label?: string;
};

/**
 * Reusable task due date selector using native Android dialog or inline iOS spinner
 * so it works reliably inside task creation and detail modals without nested Modals.
 */
export default function TaskDueDateField({
    value,
    onChange,
    status,
    minimumDate,
    label = "Due Date",
}: Props) {
    const [open, setOpen] = useState(false);
    const overdue = isTaskOverdue(value || null, status);
    const formatted = value ? formatTaskDueDate(value) : "";

    return (
        <View className="mt-4">
            <Text className="font-kumbh text-[#6B7280] mb-2">{label}</Text>

            <Pressable
                onPress={() => setOpen((prev) => !prev)}
                className="flex-row items-center justify-between rounded-xl border px-4 py-3"
                style={{
                    borderColor: overdue ? "#FCA5A5" : "#E5E7EB",
                    backgroundColor: overdue ? "#FEF2F2" : "#FFFFFF",
                }}
            >
                <View className="flex-row items-center flex-1 mr-2" style={{ gap: 8 }}>
                    <CalendarDays
                        size={17}
                        color={overdue ? "#DC2626" : "#6B7280"}
                    />
                    <Text
                        className="font-kumbh flex-1"
                        style={{
                            color: value
                                ? overdue
                                    ? "#B91C1C"
                                    : "#111827"
                                : "#9CA3AF",
                        }}
                        numberOfLines={1}
                    >
                        {formatted || "Set due date (optional)"}
                    </Text>
                    {overdue ? (
                        <View className="rounded-full bg-red-100 px-2 py-0.5">
                            <Text className="font-kumbhBold text-[10px] text-red-700">
                                Overdue
                            </Text>
                        </View>
                    ) : null}
                </View>

                {value ? (
                    <Pressable
                        onPress={(e) => {
                            e.stopPropagation();
                            setOpen(false);
                            onChange("");
                        }}
                        hitSlop={8}
                        accessibilityLabel="Clear due date"
                        className="h-6 w-6 rounded-full bg-gray-100 items-center justify-center"
                    >
                        <X size={13} color="#4B5563" />
                    </Pressable>
                ) : null}
            </Pressable>

            {open && Platform.OS !== "ios" ? (
                <DateTimePicker
                    value={dueDatePickerDate(value)}
                    mode="date"
                    display="default"
                    minimumDate={minimumDate}
                    onChange={(event, date) => {
                        setOpen(false);
                        if (!date || event?.type === "dismissed") return;
                        onChange(dueDateInputFromDate(date));
                    }}
                />
            ) : null}

            {open && Platform.OS === "ios" ? (
                <View className="mt-2 rounded-2xl border border-[#E5E7EB] bg-[#F9FAFB] px-3 pt-2 pb-1">
                    <View className="flex-row items-center justify-between px-1 pb-1">
                        <Pressable
                            onPress={() => {
                                onChange("");
                                setOpen(false);
                            }}
                        >
                            <Text className="font-kumbh text-[13px] text-[#6B7280]">
                                Clear
                            </Text>
                        </Pressable>
                        <Pressable
                            onPress={() => {
                                if (!value) {
                                    onChange(
                                        dueDateInputFromDate(
                                            dueDatePickerDate(value),
                                        ),
                                    );
                                }
                                setOpen(false);
                            }}
                        >
                            <Text className="font-kumbhBold text-[13px] text-[#4C5FAB]">
                                Done
                            </Text>
                        </Pressable>
                    </View>
                    <DateTimePicker
                        value={dueDatePickerDate(value)}
                        mode="date"
                        display="spinner"
                        minimumDate={minimumDate}
                        themeVariant="light"
                        style={{ backgroundColor: "transparent" }}
                        onChange={(event, date) => {
                            if (!date || event?.type === "dismissed") return;
                            onChange(dueDateInputFromDate(date));
                        }}
                    />
                </View>
            ) : null}
        </View>
    );
}

