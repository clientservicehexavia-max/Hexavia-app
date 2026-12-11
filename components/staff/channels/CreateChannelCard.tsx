import { useAppTheme } from "@/hooks/useAppTheme";
import { Plus } from "lucide-react-native";
import React from "react";
import { Pressable, Text, View } from "react-native";

type Props = {
  width: number;
  gap: number;
  onPress: () => void;
};

export default function CreateChannelCard({ width, gap, onPress }: Props) {
  const { colors } = useAppTheme();
  const cardWidth = Math.max(132, Math.round(width * 0.56));

  return (
    <Pressable
      onPress={onPress}
      style={{
        width: cardWidth,
        marginRight: gap,
        height: 118,
      }}
      testID="create-channel-card"
      className="items-center justify-center rounded-3xl border border-dashed border-[#4C5FAB]/40 dark:border-[#93A8FF]/45 bg-white/75 dark:bg-[#151D30]/75 p-4 active:opacity-80"
    >
      <View className="h-9 w-9 items-center justify-center rounded-full bg-[#EEF2FF] dark:bg-[#1E2949]">
        <Plus size={18} color={colors.primary} />
      </View>
      <Text className="mt-2 font-kumbhBold text-[13px] text-[#4C5FAB] dark:text-[#93A8FF]">
        New Project
      </Text>
    </Pressable>
  );
}
