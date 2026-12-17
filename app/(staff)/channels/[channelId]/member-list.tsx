import { api } from "@/api/axios";
import OptionSheet from "@/components/common/OptionSheet";
import PlatformAdaptiveHeader from "@/components/common/PlatformAdaptiveHeader";
import { PRIMARY } from "@/constants/Colors";
import { adminAddChannelMember } from "@/redux/admin/admin.thunks";
import { selectChannelById } from "@/redux/channels/channels.slice";
import {
    fetchChannelById,
    removeMemberFromChannel,
} from "@/redux/channels/channels.thunks";
import { selectUser } from "@/redux/user/user.slice";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import {
    type ChannelMemberItem,
    formatMemberRole,
    initialsFromName,
    normalizeChannelMembers,
} from "@/utils/channelDashboard";
import { isAdminLikeRole } from "@/utils/roles";
import { useLocalSearchParams } from "expo-router";
import {
    Plus,
    Search,
    ShieldCheck,
    UserMinus,
    UsersRound,
    X,
} from "lucide-react-native";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
    ActivityIndicator,
    Alert,
    FlatList,
    Image,
    Platform,
    Pressable,
    RefreshControl,
    Text,
    TextInput,
    View,
} from "react-native";
import {
    SafeAreaView,
    useSafeAreaInsets,
} from "react-native-safe-area-context";

type EligibleUser = {
    _id: string;
    fullname?: string;
    username?: string;
    email?: string;
    role?: string;
    profilePicture?: string | null;
};

function RowMember({
    item,
    canRemove,
    isRemoving,
    onRemove,
    primaryColor,
}: {
    item: ChannelMemberItem;
    canRemove?: boolean;
    isRemoving?: boolean;
    onRemove?: () => void;
    primaryColor: string;
}) {
    const displayRole = formatMemberRole(item.role);
    const isAdminLike = [
        "admin",
        "super-admin",
        "supervisor",
        "clientservice",
        "owner",
    ].includes(String(item.role || "").toLowerCase());

    return (
        <View className="mx-4 mb-2.5 rounded-[22px] bg-white dark:bg-[#151D30] border border-gray-100 dark:border-[#243049] px-4 py-3 flex-row items-center">
            {item.avatar ? (
                <Image
                    source={{ uri: item.avatar }}
                    className="w-11 h-11 rounded-2xl"
                />
            ) : (
                <View className="w-11 h-11 rounded-2xl bg-[#EEF2FF] dark:bg-[#1E2949] items-center justify-center">
                    <Text className="text-[#4C5FAB] dark:text-[#93A8FF] font-kumbhBold">
                        {initialsFromName(item.username)}
                    </Text>
                </View>
            )}

            <View className="ml-3 flex-1">
                <Text
                    className="text-[15px] text-[#111827] dark:text-slate-50 font-kumbhBold"
                    numberOfLines={1}
                >
                    {item.username || "Member"}
                </Text>
                <View className="mt-0.5 flex-row items-center">
                    {isAdminLike ? (
                        <ShieldCheck
                            size={13}
                            color={primaryColor}
                            style={{ marginRight: 4 }}
                        />
                    ) : null}
                    <Text className="text-xs text-[#6B7280] dark:text-slate-400 font-kumbh">
                        {displayRole}
                    </Text>
                </View>
            </View>

            {canRemove ? (
                <Pressable
                    onPress={onRemove}
                    disabled={isRemoving}
                    className="h-9 w-9 bg-red-50 dark:bg-red-950/60 rounded-full items-center justify-center active:opacity-75"
                    accessibilityRole="button"
                    accessibilityLabel={`Remove ${item.username || "member"}`}
                >
                    {isRemoving ? (
                        <ActivityIndicator size="small" color="#dc2626" />
                    ) : (
                        <UserMinus size={16} color="#dc2626" />
                    )}
                </Pressable>
            ) : null}
        </View>
    );
}

export default function ChannelMembersScreen() {
    const { channelId: rawId } = useLocalSearchParams<{ channelId: string }>();
    const channelId = typeof rawId === "string" ? rawId : rawId?.[0];

    const insets = useSafeAreaInsets();
    const dispatch = useAppDispatch();
    const isIOS = Platform.OS === "ios";

    const me = useAppSelector(selectUser);
    const channel = useAppSelector(selectChannelById(channelId || ""));
    const isAddingMember = useAppSelector((state) => state.admin.addingMember);

    const [refreshing, setRefreshing] = useState(false);
    const [removingId, setRemovingId] = useState<string | null>(null);
    const [isAddSheetVisible, setAddSheetVisible] = useState(false);
    const [eligibleUsers, setEligibleUsers] = useState<EligibleUser[]>([]);
    const [query, setQuery] = useState("");

    useEffect(() => {
        if (channelId && !channel) {
            dispatch(fetchChannelById(channelId));
        }
    }, [channelId, channel, dispatch]);

    const meRole = (me?.role ?? "").toLowerCase();
    const meId = me?._id ? String(me._id) : null;
    const isChannelOwner =
        !!channel &&
        !!me?._id &&
        String(
            (channel as any)?.createdBy?._id ??
                (channel as any)?.createdBy ??
                "",
        ) === String(me._id);
    const canManageMembers = isAdminLikeRole(meRole) || isChannelOwner;

    const loadEligibleUsers = useCallback(async () => {
        if (!canManageMembers || !channelId) {
            setEligibleUsers([]);
            return [] as EligibleUser[];
        }

        try {
            const { data } = await api.get<{ data?: EligibleUser[] }>(
                `/channel/${channelId}/eligible-users`,
            );
            const nextUsers = data?.data ?? [];
            setEligibleUsers(nextUsers);
            return nextUsers;
        } catch (error) {
            console.warn("[channel/eligible-users] failed", error);
            setEligibleUsers([]);
            return [] as EligibleUser[];
        }
    }, [canManageMembers, channelId]);

    useEffect(() => {
        void loadEligibleUsers();
    }, [loadEligibleUsers]);

    const onRefresh = useCallback(async () => {
        if (!channelId) return;
        setRefreshing(true);
        try {
            await dispatch(fetchChannelById(channelId)).unwrap();
            await loadEligibleUsers();
        } catch {
        } finally {
            setRefreshing(false);
        }
    }, [channelId, dispatch, loadEligibleUsers]);

    const members = useMemo(
        () => normalizeChannelMembers(channel, me),
        [channel, me],
    );

    const filteredMembers = useMemo(() => {
        const q = query.trim().toLowerCase();
        if (!q) return members;
        return members.filter(
            (m) =>
                m.username.toLowerCase().includes(q) ||
                formatMemberRole(m.role).toLowerCase().includes(q),
        );
    }, [members, query]);

    const tryRemoveMember = useCallback(
        async (member: ChannelMemberItem) => {
            if (!channelId) return;
            const rawType = (member.channelType || "normal").toLowerCase();
            const type = rawType === "member" ? "normal" : rawType;
            setRemovingId(member.id);
            try {
                await dispatch(
                    removeMemberFromChannel({
                        channelId,
                        userId: member.id,
                        type,
                    }),
                ).unwrap();
                await dispatch(fetchChannelById(channelId)).unwrap();
            } catch (err) {
                console.warn("[channel/remove-member] failed", err);
            } finally {
                setRemovingId(null);
            }
        },
        [channelId, dispatch],
    );

    const confirmRemove = useCallback(
        (member: ChannelMemberItem) => {
            if (!member?.id || !channelId) return;
            Alert.alert(
                "Remove member",
                `Remove ${member.username || "this member"} from the channel?`,
                [
                    { text: "Cancel", style: "cancel" },
                    {
                        text: "Remove",
                        style: "destructive",
                        onPress: () => tryRemoveMember(member),
                    },
                ],
            );
        },
        [channelId, tryRemoveMember],
    );

    const availableAddUsers = useMemo(() => {
        const memberIds = new Set(members.map((m) => m.id));
        const ownerId =
            channel && (channel as any)?.createdBy
                ? String(
                      typeof (channel as any).createdBy === "string"
                          ? (channel as any).createdBy
                          : ((channel as any).createdBy?._id ?? ""),
                  )
                : "";

        return eligibleUsers.filter((user) => {
            if (!user?._id) return false;
            const userId = String(user._id);
            return userId !== ownerId && !memberIds.has(userId);
        });
    }, [channel, eligibleUsers, members]);

    const addUserOptions = useMemo(() => {
        return availableAddUsers.map((user) => {
            const displayRole = user.role ?? "member";
            const displayName =
                user.fullname || user.username || user.email || "User";
            return {
                value: user._id,
                label: `${displayName} (${displayRole})`,
            };
        });
    }, [availableAddUsers]);

    const handleOpenAddMember = useCallback(async () => {
        const latestUsers = await loadEligibleUsers();
        const memberIds = new Set(members.map((m) => String(m.id)));
        const ownerId =
            channel && (channel as any)?.createdBy
                ? String(
                      typeof (channel as any).createdBy === "string"
                          ? (channel as any).createdBy
                          : ((channel as any).createdBy?._id ?? ""),
                  )
                : "";
        const nextOptions = latestUsers.filter(
            (user) =>
                user?._id &&
                String(user._id) !== ownerId &&
                !memberIds.has(String(user._id)),
        );

        if (nextOptions.length === 0) {
            Alert.alert(
                "No eligible users available",
                "No users are currently available to add to this channel.",
            );
            return;
        }
        setAddSheetVisible(true);
    }, [channel, loadEligibleUsers, members]);

    const handleAddMember = useCallback(
        async (value: string | number) => {
            if (!channelId) return;
            const channelCode = (channel as any)?.code ?? channelId;
            if (!channelCode) {
                Alert.alert(
                    "Missing channel code",
                    "Cannot add members because the channel has no code.",
                );
                return;
            }

            try {
                await dispatch(
                    adminAddChannelMember({
                        code: String(channelCode),
                        userId: String(value),
                        type: "pm",
                        channelId: String(channelId),
                    }),
                ).unwrap();
            } catch (err) {
                console.warn("[admin/add-channel-member] failed", err);
            } finally {
                try {
                    await dispatch(fetchChannelById(channelId)).unwrap();
                    await loadEligibleUsers();
                } catch {}
            }
        },
        [channel, channelId, dispatch, loadEligibleUsers],
    );

    if (!channel && !!channelId) {
        return (
            <View
                style={{ paddingTop: insets.top }}
                className="flex-1 bg-[#F5F7FB] dark:bg-[#0B1120] items-center justify-center"
            >
                <ActivityIndicator color={PRIMARY} />
                <Text className="text-[#6B7280] dark:text-slate-400 mt-3 font-kumbh">
                    Loading members...
                </Text>
            </View>
        );
    }

    return (
        <SafeAreaView
            edges={
                isIOS ? ["left", "right"] : ["top", "left", "right", "bottom"]
            }
            className="flex-1 bg-[#F5F7FB] dark:bg-[#0B1120]"
        >
            <PlatformAdaptiveHeader
                title="Project Members"
                backgroundColor="#F5F7FB"
            />

            <FlatList
                data={filteredMembers}
                keyExtractor={(m) => m.id}
                ListHeaderComponent={
                    <View className="px-4 pt-2 pb-3">
                        <View className="h-12 w-full flex-row items-center rounded-2xl border border-gray-200 dark:border-[#27344E] bg-white dark:bg-[#151D30] px-3.5">
                            <View className="mr-2.5">
                                <Search size={17} color="#9CA3AF" />
                            </View>
                            <TextInput
                                value={query}
                                onChangeText={setQuery}
                                placeholder="Search members by name or role"
                                placeholderTextColor="#9CA3AF"
                                className="h-full flex-1 font-kumbh text-[#111827] dark:text-slate-50"
                            />
                            {query.length > 0 ? (
                                <Pressable
                                    onPress={() => setQuery("")}
                                    hitSlop={8}
                                    className="ml-2 h-7 w-7 rounded-full bg-[#F3F4F6] dark:bg-[#1D263B] items-center justify-center"
                                >
                                    <X size={14} color="#9CA3AF" />
                                </Pressable>
                            ) : null}
                        </View>

                        <View className="flex-row items-center justify-between mt-3 px-0.5">
                            <Text className="text-[12px] font-kumbhBold uppercase tracking-wider text-[#6B7280] dark:text-slate-400">
                                {channel?.name
                                    ? `${channel.name} • `
                                    : ""}
                                {filteredMembers.length} member
                                {filteredMembers.length === 1 ? "" : "s"}
                            </Text>
                        </View>
                    </View>
                }
                renderItem={({ item }) => {
                    const memberRole = (item.role ?? "").toLowerCase();
                    const isPrivileged = isAdminLikeRole(memberRole);
                    const isSelf = meId === item.id;
                    const canRemoveMember =
                        canManageMembers && !isSelf && !isPrivileged;

                    return (
                        <RowMember
                            item={item}
                            canRemove={canRemoveMember}
                            isRemoving={removingId === item.id}
                            onRemove={() => confirmRemove(item)}
                            primaryColor={PRIMARY}
                        />
                    );
                }}
                refreshControl={
                    <RefreshControl
                        refreshing={refreshing}
                        onRefresh={onRefresh}
                    />
                }
                contentContainerStyle={{
                    paddingBottom: canManageMembers ? 96 : 24,
                }}
                ListEmptyComponent={
                    <View className="mx-4 mt-2 rounded-[24px] bg-white dark:bg-[#151D30] border border-gray-100 dark:border-[#243049] px-5 py-12 items-center">
                        <View className="h-12 w-12 rounded-2xl bg-[#EEF2FF] dark:bg-[#1E2949] items-center justify-center mb-3">
                            <UsersRound size={22} color={PRIMARY} />
                        </View>
                        <Text className="text-[#111827] dark:text-slate-50 font-kumbhBold">
                            {query.trim()
                                ? "No matching members"
                                : "No members found"}
                        </Text>
                        <Text className="text-[#6B7280] dark:text-slate-400 mt-1 text-center font-kumbh text-sm">
                            {query.trim()
                                ? "Try searching with another name or role."
                                : "Added members will appear here."}
                        </Text>
                    </View>
                }
            />

            <OptionSheet
                visible={isAddSheetVisible}
                onClose={() => setAddSheetVisible(false)}
                onSelect={handleAddMember}
                title="Add member to channel"
                options={addUserOptions}
                searchable
                searchPlaceholder="Search eligible team members..."
            />

            {canManageMembers ? (
                <View className="absolute bottom-6 right-5">
                    <Pressable
                        onPress={handleOpenAddMember}
                        disabled={isAddingMember}
                        accessibilityRole="button"
                        accessibilityLabel="Add member"
                        className="h-14 w-14 rounded-full bg-[#4C5FAB] items-center justify-center"
                        style={{
                            shadowColor: "#111827",
                            shadowOpacity: 0.2,
                            shadowRadius: 10,
                            shadowOffset: { width: 0, height: 4 },
                            elevation: 6,
                        }}
                    >
                        {isAddingMember ? (
                            <ActivityIndicator size="small" color="#fff" />
                        ) : (
                            <Plus size={26} color="#fff" />
                        )}
                    </Pressable>
                </View>
            ) : null}
        </SafeAreaView>
    );
}
