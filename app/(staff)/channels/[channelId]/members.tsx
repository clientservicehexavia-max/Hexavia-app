// app/(staff)/channels/[channelId]/members.tsx
import { useLocalSearchParams, useRouter } from "expo-router";
import {
    AlertTriangle,
    CalendarDays,
    CheckCircle2,
    ChevronRight,
    Clock3,
    FileAudio,
    FileImage,
    FileText,
    FileVideo,
    FolderOpen,
    Link2,
    Share2,
    StickyNote,
    UsersRound,
} from "lucide-react-native";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
    ActivityIndicator,
    Alert,
    Image,
    Platform,
    Pressable,
    RefreshControl,
    ScrollView,
    Text,
    View,
} from "react-native";
import {
    SafeAreaView,
    useSafeAreaInsets,
} from "react-native-safe-area-context";

import PlatformAdaptiveHeader from "@/components/common/PlatformAdaptiveHeader";
import { PRIMARY } from "@/constants/Colors";
import { selectChannelLinks } from "@/redux/channelLinks/channelLinks.slice";
import { fetchChannelLinks } from "@/redux/channelLinks/channelLinks.thunks";
import { selectChannelNotes } from "@/redux/channelNotes/channelNotes.slice";
import { fetchChannelNotes } from "@/redux/channelNotes/channelNotes.thunks";
import { selectChannelById } from "@/redux/channels/channels.slice";
import { fetchChannelById } from "@/redux/channels/channels.thunks";
import { selectUser } from "@/redux/user/user.slice";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import {
    buildChannelResourceSummary,
    buildChannelTaskSummary,
    initialsFromName,
    normalizeChannelMembers,
    type ResourceCategoryCounts,
} from "@/utils/channelDashboard";
import { generateChannelSummaryReport } from "@/utils/channelSummary";

function HeroChip({ children }: { children: React.ReactNode }) {
    return (
        <View className="bg-white/15 rounded-full px-3 py-1.5 mr-2 mb-2 border border-white/15">
            <Text className="text-xs text-white font-kumbh">{children}</Text>
        </View>
    );
}

function ResourceCategoryIcon({
    category,
    color,
}: {
    category: keyof ResourceCategoryCounts;
    color: string;
}) {
    switch (category) {
        case "image":
            return <FileImage size={15} color={color} />;
        case "audio":
            return <FileAudio size={15} color={color} />;
        case "video":
            return <FileVideo size={15} color={color} />;
        case "document":
            return <FileText size={15} color={color} />;
        default:
            return <FolderOpen size={15} color={color} />;
    }
}

export default function ChannelInfoScreen() {
    const { channelId: rawId } = useLocalSearchParams<{ channelId: string }>();
    const channelId = typeof rawId === "string" ? rawId : rawId?.[0];

    const insets = useSafeAreaInsets();
    const dispatch = useAppDispatch();
    const router = useRouter();

    const me = useAppSelector(selectUser);
    const channel = useAppSelector(selectChannelById(channelId || ""));
    const links = useAppSelector(selectChannelLinks(channelId || ""));
    const notes = useAppSelector(selectChannelNotes(channelId || ""));

    const [refreshing, setRefreshing] = useState(false);
    const [isGeneratingReport, setIsGeneratingReport] = useState(false);

    const loadDashboardData = useCallback(async () => {
        if (!channelId) return;
        await Promise.allSettled([
            dispatch(fetchChannelById(channelId)).unwrap(),
            dispatch(fetchChannelLinks(channelId)).unwrap(),
            dispatch(fetchChannelNotes(channelId)).unwrap(),
        ]);
    }, [channelId, dispatch]);

    useEffect(() => {
        void loadDashboardData();
    }, [loadDashboardData]);

    const onRefresh = useCallback(async () => {
        if (!channelId) return;
        setRefreshing(true);
        try {
            await loadDashboardData();
        } finally {
            setRefreshing(false);
        }
    }, [channelId, loadDashboardData]);

    const members = useMemo(
        () => normalizeChannelMembers(channel, me),
        [channel, me],
    );

    const taskSummary = useMemo(
        () => buildChannelTaskSummary((channel as any)?.tasks ?? []),
        [channel],
    );

    const resourceSummary = useMemo(
        () =>
            buildChannelResourceSummary(
                ((channel as any)?.resources ?? []) as any[],
                links,
                notes,
            ),
        [channel, links, notes],
    );

    const ownerName =
        typeof (channel as any)?.createdBy === "string"
            ? (channel as any).createdBy
            : (channel as any)?.createdBy?.fullname ||
              (channel as any)?.createdBy?.username ||
              (channel as any)?.createdBy?.name ||
              "Unknown";

    const createdDate = (channel as any)?.createdAt
        ? new Date((channel as any).createdAt).toLocaleDateString()
        : "—";

    const handleOpenTasks = useCallback(() => {
        if (!channelId) return;
        router.push({
            pathname: "/(staff)/channels/[channelId]/tasks" as any,
            params: { channelId },
        });
    }, [channelId, router]);

    const handleOpenResources = useCallback(() => {
        if (!channelId) return;
        router.push({
            pathname: "/(staff)/channels/[channelId]/resources" as any,
            params: { channelId },
        });
    }, [channelId, router]);

    const handleOpenMembers = useCallback(() => {
        if (!channelId) return;
        router.push({
            pathname: "/(staff)/channels/[channelId]/member-list" as any,
            params: { channelId },
        });
    }, [channelId, router]);

    const handleGenerateReport = useCallback(async () => {
        if (!channelId || !channel) return;

        setIsGeneratingReport(true);
        try {
            await generateChannelSummaryReport({ channelId });

            router.push({
                pathname: "/(admin)/report/[channelId]" as any,
                params: {
                    channelId,
                    title: `Export Report - ${channel.name || "Channel"}`,
                },
            });
        } catch (endpointErr: any) {
            Alert.alert(
                "Generate report failed",
                endpointErr?.message ||
                    endpointErr?.response?.data?.message ||
                    String(endpointErr) ||
                    "Please try again.",
            );
        } finally {
            setIsGeneratingReport(false);
        }
    }, [channelId, channel, router]);

    if (!channel && !!channelId) {
        return (
            <View
                style={{ paddingTop: insets.top }}
                className="flex-1 bg-[#F5F7FB] dark:bg-[#0B1120] items-center justify-center"
            >
                <ActivityIndicator color={PRIMARY} />
                <Text className="text-[#6B7280] dark:text-slate-400 mt-3 font-kumbh">
                    Loading project summary...
                </Text>
            </View>
        );
    }

    const isIOS = Platform.OS === "ios";
    const statusTotal = Math.max(taskSummary.total, 1);

    const statusSegments = [
        {
            key: "completed",
            label: "Completed",
            count: taskSummary.completed,
            color: "#10B981",
        },
        {
            key: "in-progress",
            label: "In Progress",
            count: taskSummary.inProgress,
            color: "#F59E0B",
        },
        {
            key: "not-started",
            label: "Not Started",
            count: taskSummary.notStarted,
            color: "#9CA3AF",
        },
        {
            key: "canceled",
            label: "Canceled",
            count: taskSummary.canceled,
            color: "#EF4444",
        },
    ];

    const resourceCategoryRows: {
        key: keyof ResourceCategoryCounts;
        label: string;
        count: number;
        accent: string;
    }[] = [
        {
            key: "document",
            label: "Docs",
            count: resourceSummary.categories.document,
            accent: "#4C5FAB",
        },
        {
            key: "image",
            label: "Images",
            count: resourceSummary.categories.image,
            accent: "#059669",
        },
        {
            key: "audio",
            label: "Audio",
            count: resourceSummary.categories.audio,
            accent: "#D97706",
        },
        {
            key: "video",
            label: "Video",
            count: resourceSummary.categories.video,
            accent: "#7C3AED",
        },
        {
            key: "other",
            label: "Other",
            count: resourceSummary.categories.other,
            accent: "#6B7280",
        },
    ];

    return (
        <SafeAreaView
            edges={
                isIOS ? ["left", "right"] : ["top", "left", "right", "bottom"]
            }
            className="flex-1 bg-[#F5F7FB] dark:bg-[#0B1120]"
        >
            <PlatformAdaptiveHeader
                title="Channel Info"
                backgroundColor="#F5F7FB"
            />

            <ScrollView
                className="flex-1"
                contentContainerStyle={{
                    paddingHorizontal: 16,
                    paddingTop: 10,
                    paddingBottom: 32,
                }}
                showsVerticalScrollIndicator={false}
                refreshControl={
                    <RefreshControl
                        refreshing={refreshing}
                        onRefresh={onRefresh}
                    />
                }
            >
                {/* Hero Project Dashboard Card */}
                <View
                    className="rounded-[28px] bg-[#4C5FAB] p-5 overflow-hidden"
                    style={{
                        shadowColor: "#111827",
                        shadowOpacity: 0.14,
                        shadowRadius: 18,
                        shadowOffset: { width: 0, height: 10 },
                        elevation: 4,
                    }}
                >
                    <View className="flex-row items-start justify-between">
                        <View className="flex-1 pr-3">
                            <Text className="text-white/75 text-[11px] uppercase tracking-wider font-kumbhBold">
                                Project Dashboard
                            </Text>
                            <Text
                                className="mt-1.5 text-2xl text-white font-kumbhBold"
                                numberOfLines={2}
                            >
                                {channel?.name ?? "Project"}
                            </Text>
                        </View>

                        {!!(channel as any)?.code && (
                            <View className="rounded-2xl bg-white/15 px-3 py-2 border border-white/15">
                                <Text className="text-white/70 text-[10px] uppercase font-kumbhBold">
                                    Code
                                </Text>
                                <Text className="text-white text-sm font-kumbhBold">
                                    {(channel as any).code}
                                </Text>
                            </View>
                        )}
                    </View>

                    {!!channel?.description && (
                        <Text
                            className="mt-3 text-white/85 leading-5 font-kumbh text-[13px]"
                            numberOfLines={3}
                        >
                            {channel.description}
                        </Text>
                    )}

                    {/* Overall Task Completion */}
                    <View className="mt-4 rounded-2xl bg-white/12 p-3 border border-white/15">
                        <View className="flex-row items-center justify-between">
                            <Text className="text-white/85 text-xs font-kumbhBold">
                                Overall Progress
                            </Text>
                            <Text className="text-white text-xs font-kumbhBold">
                                {taskSummary.completionRate}% ({taskSummary.completed}/
                                {Math.max(
                                    taskSummary.total - taskSummary.canceled,
                                    0,
                                )}{" "}
                                tasks)
                            </Text>
                        </View>
                        <View className="mt-2 h-2 w-full rounded-full bg-white/20 overflow-hidden">
                            <View
                                className="h-full rounded-full bg-emerald-400"
                                style={{
                                    width: `${Math.min(
                                        Math.max(taskSummary.completionRate, 0),
                                        100,
                                    )}%`,
                                }}
                            />
                        </View>
                    </View>

                    <View className="flex-row flex-wrap mt-4">
                        <HeroChip>
                            {members.length} member
                            {members.length === 1 ? "" : "s"}
                        </HeroChip>
                        <HeroChip>
                            {taskSummary.total} task
                            {taskSummary.total === 1 ? "" : "s"}
                        </HeroChip>
                        <HeroChip>
                            {resourceSummary.totalAssets} resource
                            {resourceSummary.totalAssets === 1 ? "" : "s"}
                        </HeroChip>
                        {(channel as any)?.createdAt ? (
                            <HeroChip>Created {createdDate}</HeroChip>
                        ) : null}
                        {(channel as any)?.createdBy ? (
                            <HeroChip>Owner: {ownerName}</HeroChip>
                        ) : null}
                    </View>
                </View>

                {/* Tasks Summary Card */}
                <View className="mt-4 rounded-[24px] bg-white dark:bg-[#151D30] border border-gray-100 dark:border-[#243049] p-4">
                    <View className="flex-row items-center justify-between">
                        <View className="flex-row items-center gap-2.5">
                            <View className="h-9 w-9 rounded-2xl bg-[#EEF2FF] dark:bg-[#1E2949] items-center justify-center">
                                <CheckCircle2 size={18} color={PRIMARY} />
                            </View>
                            <View>
                                <Text className="text-[16px] font-kumbhBold text-[#111827] dark:text-slate-50">
                                    Tasks Summary
                                </Text>
                                <Text className="text-[12px] font-kumbh text-[#6B7280] dark:text-slate-400">
                                    {taskSummary.total} total tracked
                                </Text>
                            </View>
                        </View>

                        <Pressable
                            onPress={handleOpenTasks}
                            hitSlop={8}
                            className="flex-row items-center gap-1 rounded-full bg-[#F3F4F6] dark:bg-[#1D263B] px-3 py-1.5"
                        >
                            <Text className="text-xs font-kumbhBold text-[#4C5FAB] dark:text-[#93A8FF]">
                                Open board
                            </Text>
                            <ChevronRight size={14} color={PRIMARY} />
                        </Pressable>
                    </View>

                    {/* Segmented Status Distribution Bar */}
                    <View className="mt-4 h-2.5 w-full flex-row rounded-full bg-gray-100 dark:bg-[#1D263B] overflow-hidden">
                        {taskSummary.total > 0
                            ? statusSegments.map((seg) =>
                                  seg.count > 0 ? (
                                      <View
                                          key={seg.key}
                                          style={{
                                              width: `${(seg.count / statusTotal) * 100}%`,
                                              backgroundColor: seg.color,
                                          }}
                                      />
                                  ) : null,
                              )
                            : null}
                    </View>

                    {/* 4-column status breakdown */}
                    <View className="mt-3.5 flex-row justify-between gap-2">
                        {statusSegments.map((seg) => (
                            <View
                                key={seg.key}
                                className="flex-1 rounded-2xl bg-[#F8FAFC] dark:bg-[#1D263B] px-2.5 py-2.5"
                            >
                                <View className="flex-row items-center gap-1.5">
                                    <View
                                        className="h-2 w-2 rounded-full"
                                        style={{ backgroundColor: seg.color }}
                                    />
                                    <Text
                                        className="text-[10px] font-kumbh text-[#6B7280] dark:text-slate-400 flex-1"
                                        numberOfLines={1}
                                    >
                                        {seg.label}
                                    </Text>
                                </View>
                                <Text className="mt-1.5 text-[16px] font-kumbhBold text-[#111827] dark:text-slate-50">
                                    {seg.count}
                                </Text>
                            </View>
                        ))}
                    </View>

                    {/* Deadlines Snapshot */}
                    <View className="mt-3 flex-row gap-2">
                        <View
                            className={`flex-1 rounded-2xl px-3 py-2.5 border ${
                                taskSummary.overdue > 0
                                    ? "bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-900/60"
                                    : "bg-[#F8FAFC] dark:bg-[#1D263B] border-transparent"
                            }`}
                        >
                            <View className="flex-row items-center gap-1.5">
                                <AlertTriangle
                                    size={13}
                                    color={
                                        taskSummary.overdue > 0
                                            ? "#DC2626"
                                            : "#9CA3AF"
                                    }
                                />
                                <Text
                                    className={`text-[11px] font-kumbh ${
                                        taskSummary.overdue > 0
                                            ? "text-red-700 dark:text-red-300"
                                            : "text-[#6B7280] dark:text-slate-400"
                                    }`}
                                >
                                    Overdue
                                </Text>
                            </View>
                            <Text
                                className={`mt-1 text-[15px] font-kumbhBold ${
                                    taskSummary.overdue > 0
                                        ? "text-red-700 dark:text-red-300"
                                        : "text-[#111827] dark:text-slate-50"
                                }`}
                            >
                                {taskSummary.overdue}
                            </Text>
                        </View>

                        <View className="flex-1 rounded-2xl bg-[#F8FAFC] dark:bg-[#1D263B] px-3 py-2.5">
                            <View className="flex-row items-center gap-1.5">
                                <Clock3 size={13} color="#D97706" />
                                <Text className="text-[11px] font-kumbh text-[#6B7280] dark:text-slate-400">
                                    Due 7d
                                </Text>
                            </View>
                            <Text className="mt-1 text-[15px] font-kumbhBold text-[#111827] dark:text-slate-50">
                                {taskSummary.dueSoon}
                            </Text>
                        </View>

                        <View className="flex-1 rounded-2xl bg-[#F8FAFC] dark:bg-[#1D263B] px-3 py-2.5">
                            <View className="flex-row items-center gap-1.5">
                                <CalendarDays size={13} color={PRIMARY} />
                                <Text className="text-[11px] font-kumbh text-[#6B7280] dark:text-slate-400">
                                    Scheduled
                                </Text>
                            </View>
                            <Text className="mt-1 text-[15px] font-kumbhBold text-[#111827] dark:text-slate-50">
                                {taskSummary.withDueDate}
                            </Text>
                        </View>
                    </View>

                    {taskSummary.priorityTasks.length > 0 ? (
                        <View className="mt-3 pt-3 border-t border-gray-100 dark:border-[#243049]">
                            <Text className="text-[11px] font-kumbhBold uppercase tracking-wider text-[#6B7280] dark:text-slate-400 mb-2">
                                Upcoming & Overdue
                            </Text>
                            {taskSummary.priorityTasks.map((item) => (
                                <Pressable
                                    key={item.id}
                                    onPress={handleOpenTasks}
                                    className="flex-row items-center justify-between py-2"
                                >
                                    <Text
                                        className="flex-1 mr-3 font-kumbh text-[13px] text-[#111827] dark:text-slate-100"
                                        numberOfLines={1}
                                    >
                                        {item.title}
                                    </Text>
                                    <View
                                        className={`rounded-full px-2.5 py-0.5 ${
                                            item.overdue
                                                ? "bg-red-100 dark:bg-red-950/60"
                                                : "bg-[#EEF2FF] dark:bg-[#1E2949]"
                                        }`}
                                    >
                                        <Text
                                            className={`text-[11px] font-kumbhBold ${
                                                item.overdue
                                                    ? "text-red-700 dark:text-red-300"
                                                    : "text-[#4C5FAB] dark:text-[#93A8FF]"
                                            }`}
                                        >
                                            {item.overdue
                                                ? `Overdue • ${item.dueLabel}`
                                                : `Due ${item.dueLabel}`}
                                        </Text>
                                    </View>
                                </Pressable>
                            ))}
                        </View>
                    ) : null}
                </View>

                {/* Resources Summary Card */}
                <View className="mt-4 rounded-[24px] bg-white dark:bg-[#151D30] border border-gray-100 dark:border-[#243049] p-4">
                    <View className="flex-row items-center justify-between">
                        <View className="flex-row items-center gap-2.5">
                            <View className="h-9 w-9 rounded-2xl bg-[#EEF2FF] dark:bg-[#1E2949] items-center justify-center">
                                <FolderOpen size={18} color={PRIMARY} />
                            </View>
                            <View>
                                <Text className="text-[16px] font-kumbhBold text-[#111827] dark:text-slate-50">
                                    Resources Summary
                                </Text>
                                <Text className="text-[12px] font-kumbh text-[#6B7280] dark:text-slate-400">
                                    {resourceSummary.totalAssets} total item
                                    {resourceSummary.totalAssets === 1
                                        ? ""
                                        : "s"}
                                </Text>
                            </View>
                        </View>

                        <Pressable
                            onPress={handleOpenResources}
                            hitSlop={8}
                            className="flex-row items-center gap-1 rounded-full bg-[#F3F4F6] dark:bg-[#1D263B] px-3 py-1.5"
                        >
                            <Text className="text-xs font-kumbhBold text-[#4C5FAB] dark:text-[#93A8FF]">
                                Open library
                            </Text>
                            <ChevronRight size={14} color={PRIMARY} />
                        </Pressable>
                    </View>

                    {/* Files, Links, Notes Totals */}
                    <View className="mt-3.5 flex-row gap-2">
                        <View className="flex-1 rounded-2xl bg-[#F8FAFC] dark:bg-[#1D263B] px-3 py-2.5">
                            <View className="flex-row items-center gap-1.5">
                                <FileText size={13} color={PRIMARY} />
                                <Text className="text-[11px] font-kumbh text-[#6B7280] dark:text-slate-400">
                                    Files
                                </Text>
                            </View>
                            <Text className="mt-1 text-[16px] font-kumbhBold text-[#111827] dark:text-slate-50">
                                {resourceSummary.totalFiles}
                            </Text>
                        </View>

                        <View className="flex-1 rounded-2xl bg-[#F8FAFC] dark:bg-[#1D263B] px-3 py-2.5">
                            <View className="flex-row items-center gap-1.5">
                                <Link2 size={13} color="#059669" />
                                <Text className="text-[11px] font-kumbh text-[#6B7280] dark:text-slate-400">
                                    Links
                                </Text>
                            </View>
                            <Text className="mt-1 text-[16px] font-kumbhBold text-[#111827] dark:text-slate-50">
                                {resourceSummary.linksCount}
                            </Text>
                        </View>

                        <View className="flex-1 rounded-2xl bg-[#F8FAFC] dark:bg-[#1D263B] px-3 py-2.5">
                            <View className="flex-row items-center gap-1.5">
                                <StickyNote size={13} color="#D97706" />
                                <Text className="text-[11px] font-kumbh text-[#6B7280] dark:text-slate-400">
                                    Notes
                                </Text>
                            </View>
                            <Text className="mt-1 text-[16px] font-kumbhBold text-[#111827] dark:text-slate-50">
                                {resourceSummary.notesCount}
                            </Text>
                        </View>
                    </View>

                    {/* File Categories Breakdown */}
                    <View className="mt-3 flex-row flex-wrap gap-2">
                        {resourceCategoryRows.map((cat) => (
                            <View
                                key={cat.key}
                                className="flex-row items-center gap-1.5 rounded-full bg-[#F8FAFC] dark:bg-[#1D263B] border border-gray-100 dark:border-[#27344E] px-3 py-1.5"
                            >
                                <ResourceCategoryIcon
                                    category={cat.key}
                                    color={cat.accent}
                                />
                                <Text className="text-xs font-kumbh text-[#4B5563] dark:text-slate-300">
                                    {cat.label}
                                </Text>
                                <Text className="text-xs font-kumbhBold text-[#111827] dark:text-slate-50">
                                    {cat.count}
                                </Text>
                            </View>
                        ))}
                    </View>

                    {resourceSummary.recentResources.length > 0 ? (
                        <View className="mt-3 pt-3 border-t border-gray-100 dark:border-[#243049]">
                            <Text className="text-[11px] font-kumbhBold uppercase tracking-wider text-[#6B7280] dark:text-slate-400 mb-2">
                                Recent Uploads
                            </Text>
                            {resourceSummary.recentResources.map((res) => (
                                <Pressable
                                    key={res.id}
                                    onPress={handleOpenResources}
                                    className="flex-row items-center justify-between py-2"
                                >
                                    <View className="flex-row items-center flex-1 mr-3 gap-2.5">
                                        <View className="h-7 w-7 rounded-xl bg-[#EEF2FF] dark:bg-[#1E2949] items-center justify-center">
                                            <ResourceCategoryIcon
                                                category={res.category}
                                                color={PRIMARY}
                                            />
                                        </View>
                                        <Text
                                            className="flex-1 font-kumbh text-[13px] text-[#111827] dark:text-slate-100"
                                            numberOfLines={1}
                                        >
                                            {res.name}
                                        </Text>
                                    </View>
                                    <Text className="text-[11px] font-kumbh text-[#6B7280] dark:text-slate-400">
                                        {res.dateLabel}
                                    </Text>
                                </Pressable>
                            ))}
                        </View>
                    ) : (
                        <Text className="mt-3 text-xs font-kumbh text-[#6B7280] dark:text-slate-400">
                            No files uploaded to this project yet.
                        </Text>
                    )}
                </View>

                {/* Separate Members Screen Entry Card */}
                <Pressable
                    onPress={handleOpenMembers}
                    className="mt-4 rounded-[24px] bg-white dark:bg-[#151D30] border border-gray-100 dark:border-[#243049] p-4 flex-row items-center justify-between active:opacity-80"
                >
                    <View className="flex-row items-center flex-1 mr-3">
                        <View className="h-11 w-11 rounded-2xl bg-[#EEF2FF] dark:bg-[#1E2949] items-center justify-center mr-3">
                            <UsersRound size={20} color={PRIMARY} />
                        </View>
                        <View className="flex-1">
                            <Text className="text-[16px] font-kumbhBold text-[#111827] dark:text-slate-50">
                                Project Members
                            </Text>
                            <Text className="text-[12px] font-kumbh text-[#6B7280] dark:text-slate-400 mt-0.5">
                                {members.length} member
                                {members.length === 1 ? "" : "s"} • Tap to view &
                                manage team
                            </Text>
                        </View>
                    </View>

                    <View className="flex-row items-center">
                        <View className="flex-row items-center mr-2">
                            {members.slice(0, 3).map((member, index) =>
                                member.avatar ? (
                                    <Image
                                        key={member.id}
                                        source={{ uri: member.avatar }}
                                        className="w-7 h-7 rounded-full border-2 border-white dark:border-[#151D30]"
                                        style={{
                                            marginLeft: index === 0 ? 0 : -8,
                                        }}
                                    />
                                ) : (
                                    <View
                                        key={member.id}
                                        className="w-7 h-7 rounded-full bg-[#EEF2FF] dark:bg-[#1E2949] border-2 border-white dark:border-[#151D30] items-center justify-center"
                                        style={{
                                            marginLeft: index === 0 ? 0 : -8,
                                        }}
                                    >
                                        <Text className="text-[10px] font-kumbhBold text-[#4C5FAB] dark:text-[#93A8FF]">
                                            {initialsFromName(member.username)}
                                        </Text>
                                    </View>
                                ),
                            )}
                        </View>
                        <ChevronRight size={18} color="#9CA3AF" />
                    </View>
                </Pressable>

                {/* Generate Report Button */}
                <Pressable
                    onPress={handleGenerateReport}
                    disabled={isGeneratingReport}
                    className="mt-4 min-h-[52px] rounded-2xl bg-[#4C5FAB] px-4 flex-row items-center justify-center active:opacity-85"
                    style={{ opacity: isGeneratingReport ? 0.72 : 1 }}
                >
                    {isGeneratingReport ? (
                        <ActivityIndicator size="small" color="#ffffff" />
                    ) : (
                        <Share2 size={18} color="#ffffff" />
                    )}
                    <Text className="ml-2 text-sm font-kumbhBold text-white">
                        {isGeneratingReport
                            ? "Generating report..."
                            : "Generate Project Report"}
                    </Text>
                </Pressable>
            </ScrollView>
        </SafeAreaView>
    );
}
