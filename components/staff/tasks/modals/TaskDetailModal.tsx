import { api } from "@/api/axios";
import OptionSheet from "@/components/common/OptionSheet";
import { CustomTextInput } from "@/components/ui/CustomInput";
import { showError } from "@/components/ui/toast";
import { fromApiStatus, toApiStatus } from "@/features/client/statusMap";
import { StatusKey, TAB_ORDER, Task } from "@/features/staff/types";
import {
    normalizeCode,
    selectCodeIndex,
} from "@/redux/channels/channels.selectors";
import { selectChannelById } from "@/redux/channels/channels.slice";
import {
    assignChannelTaskMembers,
    deleteChannelTask,
    fetchChannelById,
    fetchChannelTasks,
    unassignChannelTaskMember,
} from "@/redux/channels/channels.thunks";
import { fetchPersonalTasks } from "@/redux/personalTasks/personalTasks.thunks";
import { getToken } from "@/storage/auth";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import React, { useEffect, useMemo, useState } from "react";
import {
    ActivityIndicator,
    Alert,
    Keyboard,
    KeyboardAvoidingView,
    Modal,
    Platform,
    Pressable,
    Text,
    View,
} from "react-native";

export default function TaskDetailModal({
    visible,
    onClose,
    task,
    onTaskDeleted,
}: {
    visible: boolean;
    onClose: () => void;
    task: Task;
    onTaskDeleted?: (taskId: string) => void;
}) {
    const dispatch = useAppDispatch();

    const isPersonal = task.channelCode === "personal";
    const role = useAppSelector(
        (s) => s.auth.user?.role ?? s.user.user?.role ?? null,
    );
    const canManageAssignments = !isPersonal && role !== "staff";

    const codeIndex = useAppSelector(selectCodeIndex);

    const brr = getToken();

    const resolvedChannelId = useMemo(() => {
        if (isPersonal) return undefined;
        if ((task as any).channelId) return String((task as any).channelId);
        const norm = normalizeCode(task.channelCode);
        if (!norm) return undefined;
        const viaIndex = codeIndex.get(norm);
        return viaIndex ? String(viaIndex) : undefined;
    }, [isPersonal, task, codeIndex]);

    const freshChannel = useAppSelector((s) =>
        resolvedChannelId ? selectChannelById(resolvedChannelId)(s) : null,
    ) as any;

    const liveTask: any = useMemo(() => {
        if (!resolvedChannelId || !freshChannel?.tasks?.length) return task;

        const freshTask = (freshChannel.tasks as any[]).find(
            (entry: any) => String(entry?._id ?? entry?.id) === String(task.id),
        );

        if (!freshTask) return task;

        const freshTaskAny = freshTask as any;
        const rawAssignee = Array.isArray(freshTaskAny?.members)
            ? freshTaskAny.members[0]
            : Array.isArray((task as any)?.assignees)
              ? (task as any).assignees[0]
              : (task as any)?.assignee ?? null;

        const hydratedTask: any = {
            ...task,
            title: freshTaskAny?.name ?? task.title,
            description:
                freshTaskAny?.description ?? task.description ?? null,
            status: fromApiStatus(freshTaskAny?.status) as StatusKey,
        };
        hydratedTask.assignee = rawAssignee ?? null;
        return hydratedTask;
    }, [freshChannel, resolvedChannelId, task]);

    const [name, setName] = useState<string>(liveTask.title);
    const [desc, setDesc] = useState<string>(liveTask.description ?? "");
    const [pending, setPending] = useState<StatusKey>(liveTask.status);
    const [saving, setSaving] = useState(false);
    const [assignedMember, setAssignedMember] = useState<{
        id: string;
        name?: string | null;
        email?: string | null;
    } | null>(null);
    const [channelMembers, setChannelMembers] = useState<
        Array<{
            id: string;
            name?: string | null;
            email?: string | null;
            type?: string | null;
        }>
    >([]);
    const [membersLoading, setMembersLoading] = useState(false);
    const [showMemberPicker, setShowMemberPicker] = useState(false);
    const [assigning, setAssigning] = useState(false);
    const [unassigningId, setUnassigningId] = useState<string | null>(null);
    const [deleting, setDeleting] = useState(false);
    const [noMembers, setNoMembers] = useState(false);

    useEffect(() => {
        if (visible) {
            setName(liveTask.title);
            setDesc(liveTask.description ?? "");
            setPending(liveTask.status);
        }
    }, [visible, liveTask]);

    useEffect(() => {
        if (!visible || isPersonal || !resolvedChannelId) return;
        dispatch(fetchChannelById(resolvedChannelId));
    }, [visible, isPersonal, resolvedChannelId, dispatch]);

    const deriveAssigned = useMemo(() => {
        const raw =
            (liveTask as any)?.assignee ??
            (liveTask as any)?.assignees ??
            (liveTask as any)?.assignedTo ??
            (liveTask as any)?.members ??
            [];
        const arr = Array.isArray(raw) ? raw : raw ? [raw] : [];
        const candidate = arr[0];
        if (!candidate) return null;

        const base =
            typeof candidate === "string" ? { _id: candidate } : (candidate ?? {});
        const entry =
            base?.user ?? base?.member ?? base?.assignee ?? base ?? {};
        const id =
            entry?._id ??
            entry?.id ??
            base?._id ??
            base?.id ??
            base?.userId ??
            base?.memberId ??
            (typeof candidate === "string" ? candidate : null);
        const name =
            entry?.name ??
            entry?.fullname ??
            entry?.username ??
            entry?.email ??
            base?.name ??
            base?.email ??
            null;
        const email = entry?.email ?? base?.email ?? null;
        return {
            id: id ? String(id) : "",
            name: name ? String(name) : null,
            email: email ? String(email) : null,
        };
    }, [liveTask]);

    const resolvedAssigned = useMemo(() => {
        if (!deriveAssigned) return null;
        if (!channelMembers.length) return deriveAssigned;
        const member = channelMembers.find((m) => m.id === deriveAssigned.id);
        if (!member) return deriveAssigned;
        return {
            ...deriveAssigned,
            name: deriveAssigned.name ?? member.name ?? null,
            email: deriveAssigned.email ?? member.email ?? null,
        };
    }, [deriveAssigned, channelMembers]);

    useEffect(() => {
        if (!visible) return;
        setAssignedMember((prev) => {
            if (resolvedAssigned) return resolvedAssigned;
            if (prev) return prev;
            return null;
        });
    }, [resolvedAssigned, visible]);

    const loadMembers = React.useCallback(async () => {
        if (isPersonal || !resolvedChannelId) return [];
        setMembersLoading(true);
        setNoMembers(false);
        try {
            const res = await api.get(`/channel/${resolvedChannelId}/members`);
            const members = Array.isArray(res.data?.members)
                ? res.data.members
                : [];
            const mapped = members
                .map((m: any) => ({
                    id: String(
                        m?.id ??
                            m?._id ??
                            m?.userId ??
                            m?.user?._id ??
                            m?.user?.id ??
                            "",
                    ),
                    name:
                        m?.name ??
                        m?.fullname ??
                        m?.username ??
                        m?.user?.name ??
                        null,
                    email: m?.email ?? m?.user?.email ?? null,
                    type: m?.type ?? m?.role ?? null,
                }))
                .filter((m: any) => m.id);
            setChannelMembers(mapped);
            setNoMembers(mapped.length === 0);
            return mapped;
        } catch (err: any) {
            setNoMembers(true);
            return [];
        } finally {
            setMembersLoading(false);
        }
    }, [isPersonal, resolvedChannelId]);

    useEffect(() => {
        if (!visible || !canManageAssignments || !resolvedChannelId) return;
        loadMembers();
    }, [visible, canManageAssignments, resolvedChannelId, loadMembers]);

    const memberOptions = useMemo(
        () =>
            channelMembers.map((m) => ({
                label: `${m.name || m.email || "Member"}${m.type ? ` · ${m.type}` : ""}`,
                value: m.id,
            })),
        [channelMembers],
    );

    const handleAssignMember = async (memberId: string) => {
        if (!resolvedChannelId) {
            showError("Could not resolve channel id for this task.");
            return;
        }
        if (assigning) return;

        const currentAssignedId = assignedMember?.id;
        if (currentAssignedId && currentAssignedId !== memberId) {
            try {
                await dispatch(
                    unassignChannelTaskMember({
                        channelId: resolvedChannelId,
                        taskId: task.id,
                        userId: currentAssignedId,
                    }),
                ).unwrap();
            } catch {
                // keep going so the new assignment can still retry
            }
        }

        setAssigning(true);
        try {
            await dispatch(
                assignChannelTaskMembers({
                    channelId: resolvedChannelId,
                    taskId: task.id,
                    members: [memberId],
                }),
            ).unwrap();
            const member = channelMembers.find((m) => m.id === memberId);
            setAssignedMember({
                id: memberId,
                name: member?.name ?? null,
                email: member?.email ?? null,
            });
            await Promise.all([
                dispatch(fetchChannelById(resolvedChannelId)),
                dispatch(fetchChannelTasks(resolvedChannelId)),
            ]);
        } catch {
            // error already surfaced
        } finally {
            setAssigning(false);
        }
    };

    const handleUnassignMember = async (memberId: string) => {
        if (!resolvedChannelId) {
            showError("Could not resolve channel id for this task.");
            return;
        }
        if (unassigningId) return;
        setUnassigningId(memberId);
        try {
            await dispatch(
                unassignChannelTaskMember({
                    channelId: resolvedChannelId,
                    taskId: task.id,
                    userId: memberId,
                }),
            ).unwrap();
            setAssignedMember(null);
            await Promise.all([
                dispatch(fetchChannelById(resolvedChannelId)),
                dispatch(fetchChannelTasks(resolvedChannelId)),
            ]);
        } catch {
            // error already surfaced
        } finally {
            setUnassigningId(null);
        }
    };

    const canSave = useMemo(() => {
        const changedText =
            name.trim() !== task.title ||
            (desc.trim() || "") !== (task.description?.trim() || "");
        const changedStatus = pending !== task.status;
        return changedText || changedStatus;
    }, [name, desc, pending, task]);

    const save = async () => {
        if (!canSave || saving || deleting) return;

        try {
            setSaving(true);

            const payload = {
                channelId: !isPersonal ? resolvedChannelId : undefined,
                taskId: task.id,
                name: name.trim(),
                description: desc.trim() === "" ? null : desc.trim(),
                status: toApiStatus(pending),
            };

            if (isPersonal) {
                // PERSONAL: direct API call (adjust the path if your final route differs)
                await api.put(
                    "/personal-task",
                    {
                        taskId: payload.taskId,
                        name: payload.name,
                        description: payload.description,
                        status: payload.status,
                    },
                    brr
                        ? { headers: { Authorization: `BRR ${brr}` } }
                        : undefined,
                );

                // Refresh personal list so UI updates
                await dispatch(fetchPersonalTasks());
            } else {
                if (!resolvedChannelId) {
                    showError("Could not resolve channel id for this task.");
                    setSaving(false);
                    return;
                }

                const res = await api.put("/channel/update-task", {
                    channelId: resolvedChannelId,
                    taskId: payload.taskId,
                    name: payload.name,
                    description: payload.description,
                    status: payload.status,
                });

                // console.log(res.data);

                await dispatch(fetchChannelById(resolvedChannelId));
            }

            onClose();
        } catch (err: any) {
            console.log("TaskDetailModal direct API save error:", err);
            showError(
                err?.message ? String(err.message) : "Failed to save task.",
            );
        } finally {
            setSaving(false);
        }
    };

    const handleDeleteTask = () => {
        if (isPersonal) {
            showError(
                "Delete from this view is only available for channel tasks.",
            );
            return;
        }
        if (!resolvedChannelId) {
            showError("Could not resolve channel id for this task.");
            return;
        }
        if (deleting || saving) return;

        Alert.alert("Delete task?", "This action cannot be undone.", [
            { text: "Cancel", style: "cancel" },
            {
                text: "Delete",
                style: "destructive",
                onPress: async () => {
                    try {
                        setDeleting(true);
                        await dispatch(
                            deleteChannelTask({
                                channelId: resolvedChannelId,
                                taskId: task.id,
                            }),
                        ).unwrap();
                        await dispatch(fetchChannelTasks(resolvedChannelId));
                        onTaskDeleted?.(task.id);
                        onClose();
                    } catch {
                        // error already surfaced by thunk
                    } finally {
                        setDeleting(false);
                    }
                },
            },
        ]);
    };

    return (
        <Modal
            visible={visible}
            animationType="slide"
            transparent
            onRequestClose={onClose}
        >
            <KeyboardAvoidingView
                style={{ flex: 1 }}
                behavior={Platform.OS === "ios" ? "padding" : "height"}
                keyboardVerticalOffset={
                    Platform.select({ ios: 70, android: 0 }) as number
                }
            >
                <Pressable
                    className="flex-1 bg-black/40 justify-end"
                    onPress={() => {
                        Keyboard.dismiss();
                        onClose();
                    }}
                >
                    <Pressable
                        onPress={(e) => e.stopPropagation()}
                        className="bg-white dark:bg-[#151D30] rounded-t-[28px] px-5 py-7"
                    >
                        <View className="w-10 h-1 bg-gray-200 dark:bg-[#27344E] rounded-full self-center mb-4" />
                        <Text className="font-kumbhBold text-[20px] text-[#111827] dark:text-slate-50">
                            Task Details
                        </Text>

                        <View className="mt-2 self-start px-3 py-1 rounded-full bg-[#EEF2FF] dark:bg-[#1E2949]">
                            <Text className="font-kumbhBold text-[12px] text-primary dark:text-[#93A8FF]">
                                {isPersonal
                                    ? "Personal Task"
                                    : `Channel: ${task.channelCode}`}
                            </Text>
                        </View>

                        <Text className="font-kumbhBold text-[13px] text-[#374151] dark:text-slate-200 mt-4 mb-2">
                            Name
                        </Text>
                        <View className="rounded-2xl border border-gray-200 dark:border-[#27344E] bg-[#F9FAFB] dark:bg-[#1D263B] px-4 py-2.5">
                            <CustomTextInput
                                value={name}
                                onChangeText={setName}
                                placeholder="Enter task name"
                                className="py-1"
                            />
                        </View>

                        <Text className="font-kumbhBold text-[13px] text-[#374151] dark:text-slate-200 mt-4 mb-2">
                            Description
                        </Text>
                        <View className="rounded-2xl border border-gray-200 dark:border-[#27344E] bg-[#F9FAFB] dark:bg-[#1D263B] px-4 py-3">
                            <CustomTextInput
                                value={desc}
                                onChangeText={setDesc}
                                multiline
                                numberOfLines={4}
                                textAlignVertical="top"
                                placeholder="Add a short description"
                                style={{ minHeight: 110 }}
                            />
                        </View>

                        <Text className="font-kumbhBold text-[13px] text-[#374151] dark:text-slate-200 mt-4 mb-2">
                            Change Status
                        </Text>
                        <View className="flex-row flex-wrap" style={{ gap: 8 }}>
                            {TAB_ORDER.map((s) => {
                                const selected = pending === s;
                                return (
                                    <Pressable
                                        key={s}
                                        onPress={() => setPending(s)}
                                        className={`rounded-full px-3.5 py-2 border ${
                                            selected
                                                ? "bg-primary border-primary"
                                                : "bg-[#F9FAFB] dark:bg-[#1D263B] border-gray-200 dark:border-[#27344E]"
                                        }`}
                                    >
                                        <Text
                                            className={`font-kumbhBold text-[12px] capitalize ${
                                                selected
                                                    ? "text-white"
                                                    : "text-[#374151] dark:text-slate-200"
                                            }`}
                                        >
                                            {s.replace("-", " ")}
                                        </Text>
                                    </Pressable>
                                );
                            })}
                        </View>

                        {canManageAssignments ? (
                            <View className="mt-4">
                                <Text className="font-kumbhBold text-[13px] text-[#374151] dark:text-slate-200 mb-2">
                                    Assigned member
                                </Text>
                                {assignedMember ? (
                                    <View className="flex-row items-center justify-between rounded-2xl border border-gray-200 dark:border-[#27344E] bg-[#F9FAFB] dark:bg-[#1D263B] px-4 py-3">
                                        <View className="flex-1 mr-2">
                                            <Text className="font-kumbhBold text-[14px] text-[#111827] dark:text-slate-50">
                                                {assignedMember.name ||
                                                    assignedMember.email ||
                                                    assignedMember.id}
                                            </Text>
                                            {!!assignedMember.email && (
                                                <Text className="font-kumbh text-[12px] text-[#6B7280] dark:text-slate-400">
                                                    {assignedMember.email}
                                                </Text>
                                            )}
                                        </View>
                                        <Pressable
                                            onPress={() =>
                                                handleUnassignMember(
                                                    assignedMember.id,
                                                )
                                            }
                                            disabled={!!unassigningId}
                                            className="rounded-full px-3 py-1.5 bg-[#FEE2E2]"
                                            style={{
                                                opacity:
                                                    unassigningId ===
                                                    assignedMember.id
                                                        ? 0.6
                                                        : 1,
                                            }}
                                        >
                                            <Text className="font-kumbhBold text-[12px] text-[#B91C1C] dark:text-red-300">
                                                {unassigningId ===
                                                assignedMember.id
                                                    ? "Removing…"
                                                    : "Remove"}
                                            </Text>
                                        </Pressable>
                                    </View>
                                ) : (
                                    <Text className="font-kumbh text-[12px] text-[#9CA3AF] dark:text-slate-400">
                                        No member assigned yet.
                                    </Text>
                                )}

                                {!assignedMember ? (
                                    <Pressable
                                        onPress={async () => {
                                            if (membersLoading) return;
                                            if (!memberOptions.length) {
                                                const fetched =
                                                    await loadMembers();
                                                if (!fetched.length) return;
                                            }
                                            setShowMemberPicker(true);
                                        }}
                                        className="mt-3 rounded-2xl border border-gray-200 dark:border-[#27344E] bg-[#F9FAFB] dark:bg-[#1D263B] px-4 py-3.5"
                                    >
                                        <View className="flex-row items-center justify-between">
                                            <Text className="font-kumbh text-[14px] text-[#374151] dark:text-slate-200">
                                                Assign member
                                            </Text>
                                            {membersLoading ? (
                                                <ActivityIndicator
                                                    size="small"
                                                    color="#4C5FAB"
                                                />
                                            ) : null}
                                        </View>
                                    </Pressable>
                                ) : null}
                                {noMembers && !membersLoading ? (
                                    <Text className="mt-2 font-kumbh text-[12px] text-[#9CA3AF] dark:text-slate-400">
                                        No members found for this channel.
                                    </Text>
                                ) : null}
                            </View>
                        ) : null}

                        <View
                            className="flex-row justify-end items-center mt-6"
                            style={{ gap: 10 }}
                        >
                            {!isPersonal ? (
                                <Pressable
                                    disabled={saving || deleting}
                                    onPress={handleDeleteTask}
                                    className="mr-auto px-3 py-2.5 rounded-xl bg-red-50 dark:bg-red-950/50"
                                >
                                    <Text className="font-kumbhBold text-[#B91C1C] dark:text-red-300">
                                        {deleting ? "Deleting..." : "Delete"}
                                    </Text>
                                </Pressable>
                            ) : null}
                            <Pressable
                                disabled={saving || deleting}
                                onPress={onClose}
                                className="px-4 py-3 rounded-2xl border border-gray-200 dark:border-[#27344E] bg-white dark:bg-[#151D30]"
                            >
                                <Text className="font-kumbhBold text-[#374151] dark:text-slate-200">
                                    Close
                                </Text>
                            </Pressable>
                            <Pressable
                                onPress={save}
                                disabled={!canSave || saving || deleting}
                                className="rounded-2xl px-6 py-3"
                                style={{
                                    backgroundColor:
                                        !canSave || saving || deleting
                                            ? "#9CA3AF"
                                            : "#4C5FAB",
                                    opacity: saving ? 0.8 : 1,
                                }}
                            >
                                <Text className="font-kumbhBold text-white">
                                    {saving ? "Saving…" : "Save"}
                                </Text>
                            </Pressable>
                        </View>
                    </Pressable>
                </Pressable>
            </KeyboardAvoidingView>
            <OptionSheet
                visible={showMemberPicker}
                onClose={() => setShowMemberPicker(false)}
                onSelect={(value) => {
                    setShowMemberPicker(false);
                    handleAssignMember(String(value));
                }}
                title="Assign member"
                options={memberOptions}
            />
        </Modal>
    );
}
