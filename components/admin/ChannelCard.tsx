import { useAppTheme } from "@/hooks/useAppTheme";
import { Channel } from "@/redux/channels/channels.types";
import * as Clipboard from "expo-clipboard";
import { Copy } from "lucide-react-native";
import React, { memo, useCallback, useMemo } from "react";
import { Alert, Pressable, StyleSheet, Text, View } from "react-native";
import { showSuccess } from "../ui/toast";

type Props = {
  item: Channel;
  tint?: string;
  onPress?: () => void;
  onDelete?: () => void;
  onLongPress?: () => void;
  onCopyCode?: () => void;
};

const ChannelCard = memo(function ChannelCard({
  item,
  tint,
  onPress,
  onDelete,
  onLongPress,
  onCopyCode,
}: Props) {
  const { colors } = useAppTheme();
  const title = useMemo(() => item.name ?? "", [item.name]);
  const code = useMemo(() => item.code ?? "", [item.code]);
  const description = useMemo(
    () => item.description ?? undefined,
    [item.description],
  );

  const initials = useMemo(
    () =>
      title
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((part) => part[0]?.toUpperCase() ?? "")
        .join(""),
    [title],
  );

  const timestampSource = item.updatedAt ?? item.createdAt;
  const timestamp = timestampSource ? new Date(timestampSource) : undefined;

  const timeLabel =
    timestamp && !Number.isNaN(timestamp.getTime())
      ? new Intl.DateTimeFormat("en-US", {
          hour: "numeric",
          minute: "2-digit",
        }).format(timestamp)
      : code;

  const preview = description || `Project code: ${code}`;

  const copyCode = useCallback(async (value?: string) => {
    if (!value) {
      Alert.alert("No code", "This Project has no code to copy.");
      return;
    }
    try {
      await Clipboard.setStringAsync(value);
      showSuccess("Project code copied to clipboard.");
    } catch {
      Alert.alert("Error", "Failed to copy Project code.");
    }
  }, []);

  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      className="flex-row items-center bg-white dark:bg-[#151D30] px-4 py-3"
      style={{
        borderBottomWidth: StyleSheet.hairlineWidth,
        borderBottomColor: colors.border,
      }}
    >
      <View
        className="h-14 w-14 items-center justify-center rounded-full"
        style={{ backgroundColor: tint ?? "#D1D5DB" }}
      >
        <Text className="font-kumbhBold text-[16px] text-white">
          {initials || "CH"}
        </Text>
      </View>

      <View className="flex-1 px-3">
        <View className="flex-row items-center justify-between gap-3">
          <Text
            className="flex-1 font-kumbhBold text-[16px] text-[#111827] dark:text-slate-50"
            numberOfLines={1}
          >
            {title}
          </Text>
        </View>
        <Text
          className="mt-1 font-kumbh text-[13px] text-gray-500 dark:text-slate-400"
          numberOfLines={1}
        >
          {preview}
        </Text>
      </View>

      <View className="items-end justify-between self-stretch py-1">
        <Text className="font-kumbh text-[11px] text-gray-500 dark:text-slate-400">
          {timeLabel}
        </Text>
        <Pressable
          onPress={onCopyCode ?? (() => copyCode(item.code))}
          hitSlop={8}
          className="mt-2 items-center justify-center"
        >
          <Copy size={14} color="#9CA3AF" />
        </Pressable>
      </View>
    </Pressable>
  );
});

export default ChannelCard;
