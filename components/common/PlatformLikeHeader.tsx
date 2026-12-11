import { resolveHeaderBackgroundColor } from "@/constants/Colors";
import { useAppTheme } from "@/hooks/useAppTheme";
import { useRouter } from "expo-router";
import { ArrowLeft } from "lucide-react-native";
import React from "react";
import { Pressable, Text, View } from "react-native";

type Props = {
  title: string;
  description?: string;
  multilineTitle?: boolean;
  onTitlePress?: () => void;
  onBackPress?: () => void;
  left?: React.ReactNode;
  right?: React.ReactNode;
  backgroundColor?: string;
};

export default function PlatformLikeHeader({
  title,
  description,
  multilineTitle = false,
  onTitlePress,
  backgroundColor,
  onBackPress,
  left,
  right,
}: Props) {
  const router = useRouter();
  const { isDark, colors } = useAppTheme();
  const resolvedBg = resolveHeaderBackgroundColor(backgroundColor, isDark);
  const [leftWidth, setLeftWidth] = React.useState(44);
  const [rightWidth, setRightWidth] = React.useState(right ? 44 : 0);
  // Keep single-line titles horizontally centered across the full header while
  // staying clear of whichever side slot (left or right) is wider.
  const horizontalInset = Math.max(leftWidth, rightWidth) + 12;

  return (
    <View
      className="border-b border-gray-100 dark:border-[#243049]"
      style={{
        height: 56,
        backgroundColor: resolvedBg,
      }}
    >
      <View
        className="flex-1 flex-row items-center justify-between px-1"
        style={multilineTitle ? { alignItems: "center" } : undefined}
      >
        <View
          onLayout={(e) => {
            const w = Math.ceil(e.nativeEvent.layout.width);
            setLeftWidth((prev) => (prev === w ? prev : w));
          }}
        >
          {left ?? (
            <Pressable
              onPress={onBackPress ? onBackPress : () => router.back()}
              hitSlop={8}
              className="h-11 w-11 items-center justify-center rounded-full"
            >
              <ArrowLeft size={22} color={colors.text} />
            </Pressable>
          )}
        </View>

        {multilineTitle ? (
          <Pressable
            onPress={onTitlePress}
            disabled={!onTitlePress}
            hitSlop={8}
            className="flex-1 px-2 pt-2"
          >
            <Text
              className="font-kumbhBold text-[18px] text-left text-[#111827] dark:text-slate-50"
              numberOfLines={1}
            >
              {title}
            </Text>
            {description ? (
              <Text
                numberOfLines={1}
                className="mt-0.5 font-kumbh text-[12px] leading-4 text-[#6B7280] dark:text-slate-400"
              >
                {description}
              </Text>
            ) : null}
          </Pressable>
        ) : (
          <View className="flex-1" />
        )}

        <View
          className={right || multilineTitle ? "pr-1" : undefined}
          onLayout={(e) => {
            const w = Math.ceil(e.nativeEvent.layout.width);
            setRightWidth((prev) => (prev === w ? prev : w));
          }}
        >
          {right || (multilineTitle ? <View className="w-12" /> : null)}
        </View>
      </View>

      {!multilineTitle ? (
        <View
          pointerEvents={onTitlePress ? "box-none" : "none"}
          style={{
            position: "absolute",
            top: 0,
            bottom: 0,
            left: horizontalInset,
            right: horizontalInset,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Pressable
            onPress={onTitlePress}
            disabled={!onTitlePress}
            hitSlop={8}
            style={{
              maxWidth: "100%",
              paddingHorizontal: 8,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Text
              numberOfLines={1}
              ellipsizeMode="tail"
              className="font-kumbhBold text-[18px] text-center text-[#111827] dark:text-slate-50"
            >
              {title}
            </Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}
