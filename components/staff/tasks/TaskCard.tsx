import { STATUS_META, Task } from "@/features/staff/types";
import { formatTaskDueDate, isTaskOverdue } from "@/utils/taskDueDate";
import { CalendarDays } from "lucide-react-native";
import React, { useState } from "react";
import { Pressable, Text, View } from "react-native";
import TaskDetailModal from "./modals/TaskDetailModal";

export default function TaskCard({
    task,
    openDetail = false,
}: {
    task: Task;
    openDetail?: boolean;
}) {
    const [show, setShow] = useState(false);
    const statusColor = STATUS_META[task.status]?.bgColor ?? "#E5E7EB";
    const dueLabel = formatTaskDueDate(task.dueDate);
    const overdue = isTaskOverdue(task.dueDate, task.status);

    return (
        <>
            <Pressable
                onPress={() => setShow(true)}
                className="rounded-2xl border px-3 py-3"
                style={{ borderColor: statusColor, backgroundColor: "#FFFFFF" }}
            >
                <Text className="font-kumbh text-[#111827] text-base capitalize">
                    {task.title}
                </Text>
                {task.description ? (
                    <Text className="font-kumbh text-[#6B7280] mt-1 text-sm">
                        {task.description}
                    </Text>
                ) : null}
                {dueLabel ? (
                    <View
                        className="mt-2 self-start flex-row items-center rounded-full px-2.5 py-1"
                        style={{
                            gap: 5,
                            backgroundColor: overdue ? "#FEE2E2" : "#F3F4F6",
                        }}
                    >
                        <CalendarDays
                            size={12}
                            color={overdue ? "#B91C1C" : "#4B5563"}
                        />
                        <Text
                            className="font-kumbhBold text-[11px]"
                            style={{
                                color: overdue ? "#B91C1C" : "#4B5563",
                            }}
                        >
                            {overdue
                                ? `Overdue • ${dueLabel}`
                                : `Due ${dueLabel}`}
                        </Text>
                    </View>
                ) : null}
            </Pressable>

            <TaskDetailModal
                visible={show}
                onClose={() => setShow(false)}
                task={task}
            />
        </>
    );
}
