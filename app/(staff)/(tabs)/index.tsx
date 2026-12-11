import BotpressFab from "@/components/common/BotpressFab";
import { StaffHeader } from "@/components/common/UserHeader";
import ChannelCard from "@/components/staff/ChannelCard";
import SanctionCard from "@/components/staff/SanctionCard";
import TaskOverview from "@/components/staff/TaskOverviewCard";
import CreateChannelCard from "@/components/staff/channels/CreateChannelCard";
import CreateChannelModal from "@/components/staff/channels/CreateChannelModal";
import SkeletonChannelCard from "@/components/staff/channels/SkeletonChannelCard";
import { useAppTheme } from "@/hooks/useAppTheme";
import useChannelCardLayout from "@/hooks/useChannelCardLayout";
import {
  selectMyChannelsByUserId,
  selectStatus,
} from "@/redux/channels/channels.selectors";
import { fetchChannels } from "@/redux/channels/channels.thunks";
import { fetchPersonalTasks } from "@/redux/personalTasks/personalTasks.thunks";
import { fetchSanctions } from "@/redux/sanctions/sanctions.thunks";
import { selectUser } from "@/redux/user/user.slice";
import { fetchProfile } from "@/redux/user/user.thunks";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { ChevronRight } from "lucide-react-native";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const PALETTE = [
  "#4C5FAB",
  "#10B981",
  "#3B82F6",
  "#F59E0B",
  "#8B5CF6",
  "#EC4899",
];

const colorFor = (key?: string) => {
  const safeKey = String(key ?? "");
  let hash = 0;
  for (let i = 0; i < safeKey.length; i++) {
    hash = (hash * 31 + safeKey.charCodeAt(i)) >>> 0;
  }
  return PALETTE[hash % PALETTE.length];
};

export default function StaffHome() {
  const [showCreate, setShowCreate] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const router = useRouter();
  const dispatch = useAppDispatch();
  const { colors, isDark } = useAppTheme();

  const user = useAppSelector(selectUser);
  const userId = user?._id ?? null;

  const channels = useAppSelector((s) => selectMyChannelsByUserId(s, userId));
  const status = useAppSelector(selectStatus);

  useEffect(() => {
    dispatch(fetchProfile());
  }, [dispatch]);

  useEffect(() => {
    if (status === "idle") dispatch(fetchChannels());
  }, [status, dispatch]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      const requests: Promise<unknown>[] = [
        dispatch(fetchProfile()).unwrap(),
        dispatch(fetchChannels()).unwrap(),
        dispatch(fetchPersonalTasks()).unwrap(),
      ];
      if (userId) {
        requests.push(
          dispatch(fetchSanctions({ userId: String(userId) })).unwrap(),
        );
      }
      await Promise.allSettled(requests);
    } finally {
      setRefreshing(false);
    }
  }, [dispatch, userId]);

  const { GAP, CARD_WIDTH } = useChannelCardLayout();
  const cardWidth = Math.max(220, CARD_WIDTH - 56);

  const listData = useMemo(
    () =>
      [
        { kind: "create" as const, id: "create" },
        ...channels.map((c: any) => ({
          kind: "channel" as const,
          id: String(c._id),
          title: c.name,
          subtitle: c.description ?? "",
          code: c.code,
          logo: (c as any)?.logo ?? undefined,
          color: colorFor(c._id || (c as any)?.code || c.name),
        })),
      ] as const,
    [channels],
  );

  const isLoading = status === "loading" && channels.length === 0;
  const skeletons = useMemo(
    () =>
      Array.from({ length: 3 }, (_, i) => ({
        kind: "skeleton" as const,
        id: `skeleton-${i}`,
      })),
    [],
  );

  return (
    <SafeAreaView
      className="flex-1 bg-[#F5F7FB] dark:bg-[#0B1120]"
      edges={["top", "left", "right"]}
    >
      <StatusBar style={isDark ? "light" : "dark"} />

      <ScrollView
        className="flex-1"
        contentContainerStyle={{
          paddingHorizontal: 16,
          paddingBottom: 108,
        }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
      >
        <StaffHeader />

        {/* Projects */}
        <View className="mt-2">
          <View className="mb-3 flex-row items-center justify-between px-1">
            <Text className="font-kumbhBold text-[16px] text-[#111827] dark:text-slate-50">
              Projects
            </Text>

            <Pressable
              onPress={() => router.push("/(staff)/channels")}
              hitSlop={8}
              className="flex-row items-center active:opacity-75"
            >
              <Text className="font-kumbh text-[13px] text-[#4C5FAB] dark:text-[#93A8FF] mr-0.5">
                See all
              </Text>
              <ChevronRight size={15} color={colors.primary} />
            </Pressable>
          </View>

          <FlatList
            data={(isLoading ? skeletons : listData) as any}
            horizontal
            keyExtractor={(it: any) => `${it.kind}:${it.id}`}
            renderItem={({ item }: any) =>
              item.kind === "create" ? (
                <CreateChannelCard
                  width={cardWidth}
                  gap={GAP}
                  onPress={() => setShowCreate(true)}
                />
              ) : item.kind === "skeleton" ? (
                <SkeletonChannelCard
                  width={cardWidth}
                  gap={GAP}
                  height={118}
                />
              ) : (
                <ChannelCard width={cardWidth} gap={GAP} item={item} />
              )
            }
            showsHorizontalScrollIndicator={false}
            bounces={false}
            alwaysBounceVertical={false}
            overScrollMode="never"
            decelerationRate="fast"
            contentContainerStyle={{ paddingVertical: 2, paddingRight: 4 }}
          />
        </View>

        {/* Tasks */}
        <TaskOverview />

        {/* Sanction Grid */}
        <SanctionCard />
      </ScrollView>

      <CreateChannelModal
        visible={showCreate}
        onClose={() => setShowCreate(false)}
      />
      <BotpressFab title="Hexavia Assistant" />
    </SafeAreaView>
  );
}
