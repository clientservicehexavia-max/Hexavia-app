import { useAppTheme } from "@/hooks/useAppTheme";
import React, { useEffect, useRef } from "react";
import { Animated, View } from "react-native";

export default function SkeletonChannelCard({
  width,
  gap,
  height = 200,
}: {
  width: number;
  gap: number;
  height?: number;
}) {
  const { isDark } = useAppTheme();
  const baseBg = isDark ? "#151D30" : "#F3F4F6";
  const blockBg = isDark ? "#243049" : "#E5E7EB";
  const pulse = useRef(new Animated.Value(0.3)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 1,
          duration: 700,
          useNativeDriver: false,
        }),
        Animated.timing(pulse, {
          toValue: 0.3,
          duration: 700,
          useNativeDriver: false,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);

  return (
    <Animated.View
      style={{
        width,
        marginRight: gap,
        borderRadius: 24,
        padding: 16,
        backgroundColor: baseBg,
        opacity: pulse,
        height,
      }}
    >
      <View
        style={{
          width: 56,
          height: 56,
          borderRadius: 16,
          backgroundColor: blockBg,
          marginBottom: 12,
        }}
      />
      <View
        style={{
          height: 18,
          borderRadius: 8,
          backgroundColor: blockBg,
          width: "70%",
        }}
      />
      <View
        style={{
          height: 12,
          borderRadius: 8,
          backgroundColor: blockBg,
          width: "90%",
          marginTop: 10,
        }}
      />
      <View
        style={{
          height: 12,
          borderRadius: 8,
          backgroundColor: blockBg,
          width: "55%",
          marginTop: 8,
        }}
      />
    </Animated.View>
  );
}
