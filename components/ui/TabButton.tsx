import { useAppTheme } from "@/hooks/useAppTheme";
import type { LucideIcon } from "lucide-react-native";
import React from "react";
import { View } from "react-native";

const PRIMARY = "#4C5FAB";

type TabButtonProps = {
  focused: boolean;
  label: string;
  icon: LucideIcon;
  width?: number;
};

export default function TabButton({
  focused,
  label,
  icon: Icon,
  width = 56,
}: TabButtonProps) {
  const { isDark } = useAppTheme();
  const activeColor = isDark ? "#93A8FF" : PRIMARY;
  const inactiveColor = isDark ? "#E2E8F0" : "#6B7280";

  return (
    <View
      accessible
      accessibilityLabel={label}
      style={{
        width,
        height: 22,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Icon
        size={22}
        color={focused ? activeColor : inactiveColor}
        strokeWidth={focused ? 2.2 : 1.75}
      />
      {focused ? (
        <View
          style={{
            position: "absolute",
            bottom: -10,
            width: 5,
            height: 5,
            borderRadius: 999,
            backgroundColor: activeColor,
          }}
        />
      ) : null}
    </View>
  );
}
