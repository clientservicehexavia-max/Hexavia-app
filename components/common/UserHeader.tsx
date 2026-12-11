import { useAppTheme } from "@/hooks/useAppTheme";
import { selectUser } from "@/redux/user/user.slice";
import { fetchProfile } from "@/redux/user/user.thunks";
import type { RootState } from "@/store";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { useRouter } from "expo-router";
import { BarChart3, ClipboardList } from "lucide-react-native";
import React, { useEffect } from "react";
import { Pressable, Text, View } from "react-native";

type Variant = "admin" | "staff" | "client";

function firstNameOf(fullname?: string | null) {
  if (!fullname) return "User";
  return fullname.trim().split(/\s+/)[0];
}

function timeGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

type BaseProps = {
  /** Optional explicit title line above greeting */
  title?: string;
  /** Small badge/pill label (e.g., "Admin", "Clientservice") */
  subtitleBadge?: string;
  /** Hide the default right action icon button */
  hideRightIcon?: boolean;
  /** Icon to render on the right */
  rightIcon?: React.ReactNode;
  /** Called when right icon is pressed */
  onRightPress?: () => void;
  /** Called when avatar is pressed (defaults to role profile screen) */
  onAvatarPress?: () => void;
  /** Add extra content on the right (beside rightIcon), e.g. a filter button */
  rightExtra?: React.ReactNode;
  /** Layout className overrides if needed */
  containerClassName?: string;
};

type VariantProps = BaseProps & {
  variant: Variant;
};

function UserHeaderCore({
  variant,
  title,
  subtitleBadge,
  rightIcon,
  onRightPress,
  rightExtra,
  hideRightIcon = false,
  containerClassName,
}: VariantProps) {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const user = useAppSelector(selectUser);
  const { phase } = useAppSelector((s: RootState) => s.auth);
  const { colors } = useAppTheme();

  useEffect(() => {
    // Safe to dispatch on mount to keep profile fresh (cached server-side / reducer)
    dispatch(fetchProfile());
  }, [dispatch]);

  const loadingProfile = phase === "loading" || !user;

  if (loadingProfile) {
    return (
      <View className={`pt-2 pb-4 ${containerClassName ?? ""}`}>
        <View className="flex-row items-center justify-between px-0.5 py-1">
          <View className="flex-1 mr-3 gap-2">
            <View className="h-5 w-40 rounded-full bg-gray-200/80 dark:bg-[#1D263B]" />
            <View className="h-3 w-28 rounded-full bg-gray-200/80 dark:bg-[#1D263B]" />
          </View>
          {!hideRightIcon ? (
            <View className="h-11 w-11 rounded-2xl bg-white dark:bg-[#151D30] border border-gray-200/80 dark:border-[#243049]" />
          ) : null}
        </View>
      </View>
    );
  }

  const greetingName = firstNameOf(user?.fullname);
  const todayLabel = new Date().toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
  });

  const handleRightPress = () => {
    if (onRightPress) return onRightPress();
    if (variant === "admin") {
      router.push("/(admin)/report" as any);
    } else if (variant === "staff") {
      router.push("/(staff)/(tabs)/tasks" as any);
    } else {
      router.push("/(client)/(tabs)/tasks" as any);
    }
  };

  const defaultRightIcon =
    variant === "admin" ? (
      <BarChart3 size={19} color={colors.primary} />
    ) : (
      <ClipboardList size={19} color={colors.primary} />
    );

  const rightAccessibilityLabel =
    variant === "admin" ? "Open reports" : "Open tasks";

  return (
    <View className={`pt-2 pb-4 ${containerClassName ?? ""}`}>
      <View className="flex-row items-center justify-between px-0.5 py-1">
        <View className="flex-1 mr-3">
          <View className="flex-row items-center gap-2">
            <Text
              className="font-kumbhBold text-[20px] leading-6 text-[#111827] dark:text-slate-50"
              numberOfLines={1}
            >
              {greetingName ? `Hi, ${greetingName}` : "Hi there"}
            </Text>

            {subtitleBadge ? (
              <View className="rounded-full bg-[#EEF2FF] dark:bg-[#1E2949] border border-[#E0E7FF] dark:border-[#334375] px-2.5 py-0.5">
                <Text className="font-kumbhBold text-[10px] text-[#4C5FAB] dark:text-[#93A8FF]">
                  {subtitleBadge}
                </Text>
              </View>
            ) : null}
          </View>

          {title ? (
            <Text
              className="mt-0.5 font-kumbhBold text-[10px] uppercase tracking-[1.6px] text-[#6B7280] dark:text-slate-400"
              numberOfLines={1}
            >
              {title}
            </Text>
          ) : (
            <Text
              className="mt-0.5 font-kumbh text-[12px] text-[#6B7280] dark:text-slate-400"
              numberOfLines={1}
            >
              {timeGreeting()} • {todayLabel}
            </Text>
          )}
        </View>

        {rightExtra || !hideRightIcon ? (
          <View className="flex-row items-center" style={{ gap: 8 }}>
            {rightExtra}
            {!hideRightIcon ? (
              <Pressable
                onPress={handleRightPress}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel={rightAccessibilityLabel}
                className="h-11 w-11 items-center justify-center rounded-2xl bg-white dark:bg-[#151D30] border border-gray-200/80 dark:border-[#243049] active:opacity-80"
              >
                {rightIcon ?? defaultRightIcon}
              </Pressable>
            ) : null}
          </View>
        ) : null}
      </View>
    </View>
  );
}

/** Public wrappers that keep your current API tidy */
export function AdminHeader(props: Omit<VariantProps, "variant">) {
  return <UserHeaderCore variant="admin" {...props} />;
}
export function StaffHeader(props: Omit<VariantProps, "variant">) {
  return <UserHeaderCore variant="staff" hideRightIcon {...props} />;
}
export function ClientHeader(props: Omit<VariantProps, "variant">) {
  return <UserHeaderCore variant="client" {...props} />;
}

export default UserHeaderCore;
