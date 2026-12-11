import { api } from "@/api/axios";
import ChannelCard from "@/components/admin/ChannelCard";
import EditChannelModal from "@/components/admin/EditChannelModal";
import HeaderOverflowMenu from "@/components/common/HeaderOverflowMenu";
import PlatformAdaptiveHeader from "@/components/common/PlatformAdaptiveHeader";
import { CustomTextInput } from "@/components/ui/CustomInput";
import { showSuccess } from "@/components/ui/toast";
import { PRIMARY } from "@/constants/Colors";
import { useAppTheme } from "@/hooks/useAppTheme";
import { deleteChannelById } from "@/redux/channels/channels.thunks";
import type { Channel } from "@/redux/channels/channels.types";
import { useAppDispatch } from "@/store/hooks";
import * as Clipboard from "expo-clipboard";
import { useRouter } from "expo-router";
import {
    Plus,
    Search,
    Trash2,
    X,
} from "lucide-react-native";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
    ActivityIndicator,
    Alert,
    FlatList,
    Modal,
    Platform,
    Pressable,
    RefreshControl,
    Text,
    View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const PAGE_SIZE = 15;
const TINTS = [
    "#707fbc",
    "#60A5FA",
    "#14D699",
    "#F6A94A",
    "#9B7BF3",
    "#29C57A",
];

type AdminChannelsResponse = {
    message?: string;
    data?: Channel[];
    channels?: Channel[];
};

function hashToIndex(input: string, mod: number) {
    let h = 5381;
    for (let i = 0; i < input.length; i++) h = (h * 33) ^ input.charCodeAt(i);
    return Math.abs(h) % mod;
}

function getTint(item: { color?: string; _id?: string }, index: number) {
    if (item.color) return item.color;
    if (item._id) return TINTS[hashToIndex(item._id, TINTS.length)];
    return TINTS[index % TINTS.length];
}

export default function ChannelsIndex() {
    const router = useRouter();
    const dispatch = useAppDispatch();
    const { colors } = useAppTheme();
    const isIOS = Platform.OS === "ios";

    const [allChannels, setAllChannels] = useState<Channel[]>([]);
    const [visibleChannels, setVisibleChannels] = useState<Channel[]>([]);
    const [status, setStatus] = useState<
        "idle" | "loading" | "succeeded" | "failed"
    >("idle");
    const [error, setError] = useState<string | null>(null);

    const [query, setQuery] = useState("");
    const [searchFocused, setSearchFocused] = useState(false);
    const [refreshing, setRefreshing] = useState(false);
    const [loadingMore, setLoadingMore] = useState(false);
    const [hasMore, setHasMore] = useState(true);
    const [deletingId, setDeletingId] = useState<string | null>(null);
    const [sheetOpen, setSheetOpen] = useState(false);
    const [actionTarget, setActionTarget] = useState<Channel | null>(null);
    const [editChannel, setEditChannel] = useState<Channel | null>(null);
    const [editOpen, setEditOpen] = useState(false);

    const loadChannels = useCallback(async (page = 1) => {
        if (page === 1) {
            setStatus("loading");
            setError(null);
        }

        try {
            const { data } = await api.get<AdminChannelsResponse>(
                `/channel?page=${page}&limit=${PAGE_SIZE}`,
            );
            const list = Array.isArray(data?.data)
                ? data.data
                : Array.isArray(data?.channels)
                  ? data.channels
                  : [];

            if (page === 1) {
                setAllChannels(list);
                setVisibleChannels(list);
                setHasMore(list.length === PAGE_SIZE);
            } else {
                setVisibleChannels((prev) => [...prev, ...list]);
                setHasMore(list.length === PAGE_SIZE);
            }

            setStatus("succeeded");
        } catch (err: any) {
            if (page === 1) {
                setAllChannels([]);
                setVisibleChannels([]);
                setHasMore(false);
                setStatus("failed");
                setError(
                    err?.response?.data?.message ||
                        err?.message ||
                        "Failed to load projects.",
                );
            }
        }
    }, []);

    useEffect(() => {
        loadChannels(1);
    }, [loadChannels]);

    const onRefresh = useCallback(async () => {
        setRefreshing(true);
        try {
            await loadChannels(1);
        } finally {
            setRefreshing(false);
        }
    }, [loadChannels]);

    const loadMoreChannels = useCallback(async () => {
        if (
            loadingMore ||
            !hasMore ||
            status === "loading" ||
            refreshing ||
            visibleChannels.length === 0
        ) {
            return;
        }

        setLoadingMore(true);
        try {
            const nextPage = Math.floor(visibleChannels.length / PAGE_SIZE) + 1;
            await loadChannels(nextPage);
        } finally {
            setLoadingMore(false);
        }
    }, [
        hasMore,
        loadingMore,
        loadChannels,
        refreshing,
        status,
        visibleChannels.length,
    ]);

    const filtered = useMemo(() => {
        const q = query.trim().toLowerCase();
        const sorted = [...visibleChannels].sort((a, b) => {
            const aDate = new Date(a.updatedAt ?? a.createdAt ?? 0).getTime();
            const bDate = new Date(b.updatedAt ?? b.createdAt ?? 0).getTime();
            return bDate - aDate;
        });

        if (!q) return sorted;
        return sorted.filter((channel) => {
            const name = (channel.name || "").toLowerCase();
            const code = (channel.code || "").toLowerCase();
            const desc = (channel.description || "").toLowerCase();
            return name.includes(q) || code.includes(q) || desc.includes(q);
        });
    }, [visibleChannels, query]);

    const initialLoading = status === "loading" && visibleChannels.length === 0;

    const openActions = (channel: Channel) => {
        setActionTarget(channel);
        setSheetOpen(true);
    };

    const closeActions = () => setSheetOpen(false);

    const confirmDelete = (channelId: string, name?: string) => {
        closeActions();
        if (!channelId) return;
        Alert.alert(
            "Delete Project",
            `Are you sure you want to delete \"${name || "this project"}\"? This cannot be undone.`,
            [
                { text: "Cancel", style: "cancel" },
                {
                    text: "Delete",
                    style: "destructive",
                    onPress: async () => {
                        setDeletingId(channelId);
                        try {
                            await dispatch(
                                deleteChannelById({ channelId }),
                            ).unwrap();
                            await loadChannels(1);
                        } catch (err) {
                            // errors already toasted in thunk
                        } finally {
                            setDeletingId(null);
                        }
                    },
                },
            ],
        );
    };

    const copyCode = async (code?: string) => {
        if (!code) {
            Alert.alert("No code", "This Project has no code to copy.");
            return;
        }
        try {
            await Clipboard.setStringAsync(code);
            showSuccess("Project code copied to clipboard.");
        } catch (e) {
            Alert.alert("Error", "Failed to copy Project code.");
        }
    };

    const openCreate = () => router.push("/(admin)/channels/create");
    const openDeleted = () => router.push("/(admin)/channels/deleted");

    return (
        <SafeAreaView
            edges={isIOS ? ["left", "right"] : ["top", "left", "right"]}
            className="flex-1 bg-[#F5F7FB] dark:bg-[#0B1120]"
        >
            <PlatformAdaptiveHeader
                title="Projects"
                headerLeft={() => null}
                headerRight={({ tintColor }) => (
                    <HeaderOverflowMenu
                        tintColor={tintColor}
                        wrapperClassName="ios:mr-3"
                        items={[
                            {
                                key: "create",
                                title: "New Project",
                                sfSymbol: "plus",
                                icon: (
                                    <Plus
                                        size={18}
                                        color={colors.primaryText}
                                    />
                                ),
                                onPress: openCreate,
                            },
                            {
                                key: "deleted",
                                title: "Deleted Projects",
                                sfSymbol: "trash",
                                icon: <Trash2 size={18} color={colors.text} />,
                                onPress: openDeleted,
                            },
                        ]}
                    />
                )}
                backgroundColor="#F5F7FB"
            />

            <FlatList
                data={filtered}
                keyExtractor={(item) => item._id}
                refreshControl={
                    <RefreshControl
                        refreshing={refreshing}
                        onRefresh={onRefresh}
                    />
                }
                contentContainerStyle={{ paddingBottom: 24 }}
                onEndReached={loadMoreChannels}
                onEndReachedThreshold={0.2}
                ListFooterComponent={
                    loadingMore && filtered.length > 0 ? (
                        <View className="items-center py-4">
                            <ActivityIndicator size="small" color={PRIMARY} />
                        </View>
                    ) : null
                }
                ListHeaderComponent={
                    <View className="px-4 pt-2 pb-3">
                        <View
                            className={`h-14 w-full flex-row items-center rounded-2xl border bg-white dark:bg-[#151D30] px-4 ${
                                searchFocused
                                    ? "border-primary dark:border-[#93A8FF]"
                                    : "border-gray-200 dark:border-[#27344E]"
                            }`}
                        >
                            <View className="mr-3">
                                <Search
                                    size={18}
                                    color={searchFocused ? colors.primary : colors.iconMuted}
                                />
                            </View>
                            <CustomTextInput
                                value={query}
                                onChangeText={setQuery}
                                onFocus={() => setSearchFocused(true)}
                                onBlur={() => setSearchFocused(false)}
                                placeholder="Search projects by name or code"
                                className="h-full flex-1"
                                returnKeyType="search"
                            />
                            {query.length > 0 ? (
                                <Pressable
                                    onPress={() => setQuery("")}
                                    hitSlop={8}
                                    className="ml-2 h-7 w-7 rounded-full bg-[#F3F4F6] dark:bg-[#1D263B] items-center justify-center"
                                >
                                    <X size={14} color={colors.iconMuted} />
                                </Pressable>
                            ) : null}
                        </View>
                    </View>
                }
                ListEmptyComponent={
                    initialLoading && !refreshing ? (
                        <View className="items-center justify-center py-16">
                            <ActivityIndicator color={PRIMARY} />
                            <Text className="mt-2 font-kumbh text-gray-500 dark:text-slate-400">
                                Loading Projects...
                            </Text>
                        </View>
                    ) : !initialLoading ? (
                        <View className="px-5 py-16">
                            <Text className="text-center font-kumbh text-gray-500 dark:text-slate-400">
                                {status === "failed" && error
                                    ? `Error: ${error}`
                                    : "No Projects found."}
                            </Text>
                        </View>
                    ) : null
                }
                renderItem={({ item, index }) => (
                    <ChannelCard
                        item={item}
                        tint={getTint(item, index)}
                        onPress={() => {
                            router.push({
                                pathname: "/(admin)/chats/[channelId]",
                                params: { channelId: item._id },
                            });
                        }}
                        onLongPress={() => openActions(item)}
                        onDelete={() => openActions(item)}
                        onCopyCode={() => copyCode(item.code)}
                    />
                )}
            />

            <Modal
                transparent
                visible={sheetOpen}
                animationType="fade"
                onRequestClose={closeActions}
            >
                <Pressable
                    onPress={closeActions}
                    style={{
                        flex: 1,
                        backgroundColor: "rgba(0,0,0,0.3)",
                        justifyContent: "flex-end",
                    }}
                >
                    <View
                        style={{
                            backgroundColor: colors.card,
                            padding: 16,
                            borderTopLeftRadius: 16,
                            borderTopRightRadius: 16,
                        }}
                    >
                        <Text className="mb-3 text-center font-kumbhBold text-base text-[#111827] dark:text-slate-50">
                            Chat Actions
                        </Text>
                        <Pressable
                            onPress={() => {
                                if (!actionTarget) return;
                                setEditChannel(actionTarget);
                                setEditOpen(true);
                                closeActions();
                            }}
                            disabled={!actionTarget}
                            className="py-3"
                        >
                            <Text className="text-center font-kumbh text-gray-700 dark:text-slate-200">
                                Edit Chat
                            </Text>
                        </Pressable>
                        <View className="h-[1px] bg-gray-200 dark:bg-[#27344E]" />
                        <Pressable
                            onPress={() =>
                                actionTarget && copyCode(actionTarget.code)
                            }
                            disabled={!actionTarget}
                            className="py-3"
                        >
                            <Text className="text-center font-kumbh text-gray-700 dark:text-slate-200">
                                Copy Code
                            </Text>
                        </Pressable>
                        <View className="h-[1px] bg-gray-200 dark:bg-[#27344E]" />
                        <Pressable
                            onPress={() =>
                                actionTarget &&
                                confirmDelete(
                                    actionTarget._id,
                                    actionTarget.name,
                                )
                            }
                            disabled={
                                !actionTarget ||
                                deletingId === actionTarget?._id
                            }
                            className="py-3"
                        >
                            <Text className="text-center font-kumbh text-red-600 dark:text-red-300">
                                {deletingId === actionTarget?._id
                                    ? "Deleting..."
                                    : "Delete Chat"}
                            </Text>
                        </Pressable>
                        <View className="h-[1px] bg-gray-200 dark:bg-[#27344E]" />
                        <Pressable onPress={closeActions} className="py-3">
                            <Text className="text-center font-kumbh text-gray-700 dark:text-slate-200">
                                Cancel
                            </Text>
                        </Pressable>
                    </View>
                </Pressable>
            </Modal>
            <EditChannelModal
                visible={editOpen}
                channel={editChannel}
                onClose={() => {
                    setEditOpen(false);
                    setEditChannel(null);
                    loadChannels(1);
                }}
            />
        </SafeAreaView>
    );
}
