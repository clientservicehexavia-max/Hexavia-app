import { useAppTheme } from "@/hooks/useAppTheme";
import type { BottomTabBarProps } from "@react-navigation/bottom-tabs";
import { CommonActions } from "@react-navigation/native";
import React, { useEffect, useState } from "react";
import { Keyboard, Platform, Pressable, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const PILL_HEIGHT = 64;
const PILL_RADIUS = 32;

export default function FloatingTabBar({
  state,
  descriptors,
  navigation,
}: BottomTabBarProps) {
  const { isDark, colors } = useAppTheme();
  const insets = useSafeAreaInsets();
  const [keyboardVisible, setKeyboardVisible] = useState(false);

  const focusedRoute = state.routes[state.index];
  const focusedOptions = descriptors[focusedRoute.key]?.options;
  const hideOnKeyboard = focusedOptions?.tabBarHideOnKeyboard ?? false;

  useEffect(() => {
    const showEvent =
      Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";
    const hideEvent =
      Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";

    const showSub = Keyboard.addListener(showEvent, () =>
      setKeyboardVisible(true),
    );
    const hideSub = Keyboard.addListener(hideEvent, () =>
      setKeyboardVisible(false),
    );

    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  if (hideOnKeyboard && keyboardVisible) {
    return null;
  }

  const pillBackground = isDark ? "#131B2E" : "#FFFFFF";
  const pillBorder = isDark ? "#243049" : "#E5E7EB";
  const activeColor = isDark ? "#93A8FF" : "#4C5FAB";
  const inactiveColor = isDark ? "#E2E8F0" : "#6B7280";

  return (
    <View
      style={{
        backgroundColor: colors.canvas,
        paddingHorizontal: 16,
        paddingTop: 6,
        // paddingBottom: Math.max(insets.bottom, 12),
        paddingBottom: insets.bottom - 10,
      }}
    >
      <View
        style={{
          borderRadius: PILL_RADIUS,
          backgroundColor: pillBackground,
          shadowColor: "#000000",
          shadowOffset: { width: 0, height: 8 },
          shadowOpacity: isDark ? 0.35 : 0.08,
          shadowRadius: 18,
          elevation: 10,
        }}
      >
        <View
          accessibilityRole="tablist"
          style={{
            height: PILL_HEIGHT,
            borderRadius: PILL_RADIUS,
            borderWidth: 1,
            borderColor: pillBorder,
            backgroundColor: pillBackground,
            overflow: "hidden",
            flexDirection: "row",
            alignItems: "center",
            paddingHorizontal: 10,
            paddingBottom: 5,
          }}
        >
          {state.routes.map((route, index) => {
            const { options } = descriptors[route.key];
            const itemStyle = StyleSheet.flatten(options.tabBarItemStyle);
            if (itemStyle?.display === "none") {
              return null;
            }
            if (
              typeof options.tabBarButton === "function" &&
              options.tabBarButton({ children: null } as any) === null
            ) {
              return null;
            }

            const focused = state.index === index;

            const onPress = () => {
              const event = navigation.emit({
                type: "tabPress",
                target: route.key,
                canPreventDefault: true,
              });

              if (!focused && !event.defaultPrevented) {
                navigation.dispatch({
                  ...CommonActions.navigate(route),
                  target: state.key,
                });
              }
            };

            const onLongPress = () => {
              navigation.emit({
                type: "tabLongPress",
                target: route.key,
              });
            };

            return (
              <Pressable
                key={route.key}
                onPress={onPress}
                onLongPress={onLongPress}
                accessibilityRole="tab"
                accessibilityState={{ selected: focused }}
                accessibilityLabel={options.tabBarAccessibilityLabel}
                testID={options.tabBarButtonTestID}
                style={{
                  flex: 1,
                  height: PILL_HEIGHT,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                {options.tabBarIcon
                  ? options.tabBarIcon({
                      focused,
                      color: focused ? activeColor : inactiveColor,
                      size: 22,
                    })
                  : null}
              </Pressable>
            );
          })}
        </View>
      </View>
    </View>
  );
}
