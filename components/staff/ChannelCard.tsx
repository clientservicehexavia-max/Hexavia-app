import { useRouter } from "expo-router";
import React from "react";
import { Pressable, Text, View } from "react-native";

interface ChannelCardItem {
  id: string;
  title: string;
  subtitle: string;
  logo?: string;
  color: string;
  code: string;
}

type Props = {
  item: ChannelCardItem;
  width: number;
  gap: number;
  isMember?: boolean;
  onJoin?: (code: string) => void;
};

function ChannelCard({ item, width, gap }: Props) {
  const router = useRouter();

  const handlePress = () => {
    const channelId = item.id ?? (item as any)?._id;
    if (!channelId) return;
    router.push({
      pathname: "/(staff)/(tabs)/chats/[channelId]" as any,
      params: { channelId: String(channelId) },
    });
  };

  return (
    <Pressable
      onPress={handlePress}
      style={{ width, marginRight: gap, height: 118 }}
      className="justify-between rounded-3xl border border-gray-100 dark:border-[#243049] bg-white dark:bg-[#151D30] p-4 active:opacity-85"
    >
      <View className="flex-row items-center justify-between gap-2">
        <View className="flex-row items-center flex-1">
          <View
            className="mr-2 h-2.5 w-2.5 rounded-full"
            style={{ backgroundColor: item.color }}
          />
          <Text
            className="flex-1 font-kumbhBold text-[15px] text-[#111827] dark:text-slate-50"
            numberOfLines={1}
          >
            {item.title}
          </Text>
        </View>

        {item.code ? (
          <Text
            className="font-kumbh text-[11px] text-[#9CA3AF] dark:text-slate-400"
            numberOfLines={1}
          >
            #{item.code}
          </Text>
        ) : null}
      </View>

      <Text
        className="font-kumbh text-[12px] leading-[18px] text-[#6B7280] dark:text-slate-400"
        numberOfLines={2}
      >
        {item.subtitle?.trim() || "Workspace chat & tasks"}
      </Text>
    </Pressable>
  );
}

export default React.memo(ChannelCard);
