import { useAppTheme } from "@/hooks/useAppTheme";
import {
  selectSanctions,
  selectSanctionsLoading,
  selectSanctionsState,
} from "@/redux/sanctions/sanctions.slice";
import { fetchSanctions } from "@/redux/sanctions/sanctions.thunks";
import { selectUser } from "@/redux/user/user.slice";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { useRouter } from "expo-router";
import { ChevronRight, ShieldAlert, ShieldCheck } from "lucide-react-native";
import React, { useEffect, useMemo } from "react";
import { Pressable, Text, View } from "react-native";

const SanctionCard = () => {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const { colors, isDark } = useAppTheme();

  const user = useAppSelector(selectUser);
  const userId = user?._id ? String(user._id) : null;
  const rawRows = useAppSelector(selectSanctions);
  const loading = useAppSelector(selectSanctionsLoading);
  const { fetchedFor } = useAppSelector(selectSanctionsState);

  const hasFetched = Boolean(
    userId && (fetchedFor?.[userId] || fetchedFor?._all),
  );

  useEffect(() => {
    if (!userId || hasFetched || loading) return;
    dispatch(fetchSanctions({ userId }));
  }, [dispatch, userId, hasFetched, loading]);

  const { activeCount, resolvedCount } = useMemo(() => {
    if (!userId || !Array.isArray(rawRows)) {
      return { activeCount: 0, resolvedCount: 0 };
    }
    let active = 0;
    let resolved = 0;
    for (const r of rawRows as any[]) {
      const uid = r?.sanctionUser?._id || r?.user?._id || r?.userId;
      if (String(uid ?? "") !== userId) continue;
      if (r?.isActive) active += 1;
      else resolved += 1;
    }
    return { activeCount: active, resolvedCount: resolved };
  }, [rawRows, userId]);

  const hasActive = activeCount > 0;
  const showCounts = hasFetched || activeCount + resolvedCount > 0;

  return (
    <Pressable
      onPress={() => router.push("/(staff)/sanctions")}
      className="mt-5 flex-row items-center justify-between rounded-3xl border border-gray-100 dark:border-[#243049] bg-white dark:bg-[#151D30] p-4 active:opacity-85"
    >
      <View className="flex-row items-center flex-1 mr-3">
        <View
          className={`mr-3.5 h-11 w-11 items-center justify-center rounded-2xl ${
            hasActive
              ? "bg-rose-50 dark:bg-rose-950/50"
              : "bg-[#EEF2FF] dark:bg-[#1E2949]"
          }`}
        >
          {hasActive ? (
            <ShieldAlert size={20} color={isDark ? "#FDA4AF" : "#E11D48"} />
          ) : (
            <ShieldCheck size={20} color={colors.primary} />
          )}
        </View>

        <View className="flex-1">
          <Text className="font-kumbhBold text-[15px] text-[#111827] dark:text-slate-50">
            Sanction Grid
          </Text>
          <Text
            className={`mt-0.5 font-kumbh text-[12px] ${
              hasActive
                ? "text-rose-600 dark:text-rose-400"
                : "text-[#6B7280] dark:text-slate-400"
            }`}
            numberOfLines={1}
          >
            {!showCounts
              ? "Accountability & compliance"
              : hasActive
                ? `${activeCount} active • ${resolvedCount} resolved`
                : resolvedCount > 0
                  ? `All clear • ${resolvedCount} resolved`
                  : "All clear • No active sanctions"}
          </Text>
        </View>
      </View>

      <ChevronRight size={18} color={colors.iconMuted} />
    </Pressable>
  );
};

export default SanctionCard;
