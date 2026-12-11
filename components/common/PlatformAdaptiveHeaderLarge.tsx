import { useAppTheme } from "@/hooks/useAppTheme";
import { Stack } from "expo-router";
import React from "react";
import { Platform, Text, View } from "react-native";

type Props = {
  title: string;
  headerLarge?: boolean;
  headerRight?: (props: { tintColor?: string }) => React.ReactNode;
};

export default function PlatformAdaptiveHeaderLarge({
  title,
  headerRight,
}: Props) {
  const isIOS = Platform.OS === "ios";
  const { colors } = useAppTheme();

  return (
    <>
      <Stack.Screen
        options={{
          headerShown: isIOS,
          headerBackVisible: false,
          title,
          headerLargeTitle: true,
          headerShadowVisible: false,
          headerStyle: { backgroundColor: colors.canvas },
          headerTintColor: colors.text,
          headerTitleStyle: {
            fontFamily: "KumbhSans-Bold",
            color: colors.text,
          },
          headerLeft: () => null,
          headerRight: isIOS ? headerRight : undefined,
        }}
      />

      {!isIOS ? (
        <View className="px-2" style={{ height: 50 }}>
          <View className="flex-1 flex-row items-center justify-between">
            <View className="w-12" />

            <Text className="ml-1 text-center font-kumbhBold text-[20px] text-[#111827] dark:text-slate-50">
              {title}
            </Text>

            <View className="pr-1">
              {headerRight ? (
                headerRight({ tintColor: colors.text })
              ) : (
                <View className="w-12" />
              )}
            </View>
          </View>
        </View>
      ) : null}
    </>
  );
}
