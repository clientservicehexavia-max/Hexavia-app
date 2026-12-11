import { useAppTheme } from "@/hooks/useAppTheme";
import {
  selectAllPersonalTasks,
  selectPersonalTasksStatus,
} from "@/redux/personalTasks/personalTasks.selectors";
import { fetchPersonalTasks } from "@/redux/personalTasks/personalTasks.thunks";
import { selectUser } from "@/redux/user/user.slice";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { router } from "expo-router";
import { ChevronRight } from "lucide-react-native";
import React, { useEffect, useMemo } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";

type UiTask = {
  id: string;
  title: string;
  status: "in-progress" | "not-started" | "completed" | "canceled";
  createdAt: number;
};

const fromApiStatus = (s?: string | null): UiTask["status"] => {
  const v = (s ?? "").toLowerCase().replace(/_/g, "-");
  if (v === "in-progress") return "in-progress";
  if (v === "not-started" || v === "pending" || v === "todo")
    return "not-started";
  if (v === "completed" || v === "done") return "completed";
  if (v === "canceled" || v === "cancelled") return "canceled";
  return "in-progress";
};

const statusMeta = (status: UiTask["status"]) => {
  if (status === "completed") return { label: "Done", dot: "#22C55E" };
  if (status === "not-started") return { label: "Todo", dot: "#9CA3AF" };
  if (status === "canceled") return { label: "Canceled", dot: "#EF4444" };
  return { label: "Active", dot: "#4C5FAB" };
};

export default function TasksOverviewCard() {
  const dispatch = useAppDispatch();
  const { colors } = useAppTheme();
  const user = useAppSelector(selectUser);
  const personalTasks = useAppSelector(selectAllPersonalTasks);
  const personalStatus = useAppSelector(selectPersonalTasksStatus);

  useEffect(() => {
    if (personalStatus === "idle") {
      dispatch(fetchPersonalTasks());
    }
  }, [dispatch, personalStatus]);

  const tasks: UiTask[] = useMemo(
    () =>
      personalTasks
        .map((t) => ({
          id: t.id,
          title: t.title,
          status: fromApiStatus(t.status),
          createdAt:
            typeof t.createdAt === "number"
              ? t.createdAt
              : t.createdAt
                ? new Date(t.createdAt).getTime()
                : 0,
        }))
        .sort((a, b) => b.createdAt - a.createdAt),
    [personalTasks],
  );

  const openCount = useMemo(
    () =>
      tasks.filter(
        (t) => t.status !== "completed" && t.status !== "canceled",
      ).length,
    [tasks],
  );

  const latest = tasks.slice(0, 3);
  const loading = personalStatus === "loading" && latest.length === 0;

  const viewAllTasksPath =
    user?.role === "staff"
      ? ("/(staff)/(tabs)/tasks" as const)
      : ("/(client)/(tabs)/tasks" as const);

  return (
    <View className="mt-6">
      <View className="mb-3 flex-row items-center justify-between px-1">
        <View className="flex-row items-center gap-2">
          <Text className="font-kumbhBold text-[16px] text-[#111827] dark:text-slate-50">
            Tasks
          </Text>
          {openCount > 0 ? (
            <Text className="font-kumbh text-[12px] text-[#6B7280] dark:text-slate-400">
              {openCount} open
            </Text>
          ) : null}
        </View>

        <Pressable
          onPress={() => router.push({ pathname: viewAllTasksPath })}
          hitSlop={8}
          className="flex-row items-center active:opacity-75"
        >
          <Text className="font-kumbh text-[13px] text-[#4C5FAB] dark:text-[#93A8FF] mr-0.5">
            See all
          </Text>
          <ChevronRight size={15} color={colors.primary} />
        </Pressable>
      </View>

      <View className="overflow-hidden rounded-3xl border border-gray-100 dark:border-[#243049] bg-white dark:bg-[#151D30]">
        {loading ? (
          <View className="flex-row items-center justify-center py-6">
            <ActivityIndicator size="small" color={colors.primary} />
            <Text className="ml-2.5 font-kumbh text-[13px] text-[#6B7280] dark:text-slate-400">
              Loading tasks…
            </Text>
          </View>
        ) : latest.length === 0 ? (
          <Pressable
            onPress={() => router.push({ pathname: viewAllTasksPath })}
            className="flex-row items-center justify-between px-4 py-4 active:opacity-80"
          >
            <Text className="font-kumbh text-[13px] text-[#6B7280] dark:text-slate-400">
              No personal tasks yet
            </Text>
            <Text className="font-kumbhBold text-[12px] text-[#4C5FAB] dark:text-[#93A8FF]">
              Open Tasks
            </Text>
          </Pressable>
        ) : (
          latest.map((item, idx) => {
            const meta = statusMeta(item.status);
            return (
              <React.Fragment key={item.id}>
                {idx > 0 ? (
                  <View className="mx-4 h-px bg-gray-100 dark:bg-[#1D263B]" />
                ) : null}
                <Pressable
                  onPress={() => router.push({ pathname: viewAllTasksPath })}
                  className="flex-row items-center justify-between px-4 py-3.5 active:bg-gray-50 dark:active:bg-[#1B253B]"
                >
                  <View className="flex-row items-center flex-1 pr-3">
                    <View
                      className="mr-3 h-2 w-2 rounded-full"
                      style={{ backgroundColor: meta.dot }}
                    />
                    <Text
                      className="flex-1 font-kumbh text-[14px] text-[#111827] dark:text-slate-100"
                      numberOfLines={1}
                    >
                      {item.title}
                    </Text>
                  </View>
                  <Text className="font-kumbh text-[12px] text-[#9CA3AF] dark:text-slate-400">
                    {meta.label}
                  </Text>
                </Pressable>
              </React.Fragment>
            );
          })
        )}
      </View>
    </View>
  );
}
