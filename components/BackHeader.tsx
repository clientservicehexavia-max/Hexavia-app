import { useAppTheme } from "@/hooks/useAppTheme";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useRouter } from "expo-router";
import React from "react";
import { Pressable, Text, View } from "react-native";

export default function BackHeader({ title }: { title: string }) {
  const router = useRouter();
  const { isDark, colors } = useAppTheme();

  return (
    <View className="mt-2 flex-row items-center justify-between px-4 pt-4 pb-2">
      <Pressable
        onPress={() => router.back()}
        className="h-10 w-10 items-center justify-center rounded-full border border-gray-100 dark:border-[#243049] bg-white dark:bg-[#151D30]"
        android_ripple={{ color: isDark ? "#27344E" : "#e5e7eb", radius: 24 }}
      >
        <Ionicons name="chevron-back" size={22} color={colors.text} />
      </Pressable>
      <Text className="font-kumbhBold text-xl text-[#111827] dark:text-slate-50">
        {title}
      </Text>
      <View className="w-10" />
    </View>
  );
}
