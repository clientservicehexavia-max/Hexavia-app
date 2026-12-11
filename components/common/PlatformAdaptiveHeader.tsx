import { Stack, useRouter } from "expo-router";
import { Platform, Pressable, Text } from "react-native";

import { resolveHeaderBackgroundColor } from "@/constants/Colors";
import PlatformLikeHeader from "@/components/common/PlatformLikeHeader";
import { useAppTheme } from "@/hooks/useAppTheme";
import { HeaderBackButton } from "@react-navigation/elements";
import { StatusBar } from "expo-status-bar";
import React from "react";

type Props = {
  title: string;
  description?: string;
  multilineTitle?: boolean;
  onTitlePress?: () => void;
  onBackPress?: () => void;
  headerRight?: (props: { tintColor?: string }) => React.ReactNode;
  headerLeft?: (props: { tintColor?: string }) => React.ReactNode;
  backgroundColor?: string;
};

export default function PlatformAdaptiveHeader({
  title,
  description,
  multilineTitle = false,
  onTitlePress,
  onBackPress,
  headerRight,
  headerLeft,
  backgroundColor = "#FFF",
}: Props) {
  const isIOS = Platform.OS === "ios";
  const router = useRouter();
  const { isDark, colors } = useAppTheme();
  const resolvedBackgroundColor = resolveHeaderBackgroundColor(
    backgroundColor,
    isDark,
  );
  const headerLeftResolved = React.useMemo(() => {
    if (headerLeft) return headerLeft;
    return ({ tintColor }: { tintColor?: string }) => (
      <HeaderBackButton
        tintColor={tintColor}
        displayMode="minimal"
        onPress={onBackPress ? onBackPress : () => router.back()}
      />
    );
  }, [headerLeft, onBackPress, router]);

  const headerTitleComponent = React.useMemo(() => {
    if (!multilineTitle && !onTitlePress) return undefined;
    if (!multilineTitle) {
      return () => (
        <Pressable
          onPress={onTitlePress}
          hitSlop={8}
          style={{
            flexShrink: 1,
            alignSelf: "center",
            justifyContent: "center",
            alignItems: "center",
          }}
        >
          <Text
            numberOfLines={1}
            ellipsizeMode="tail"
            style={{
              fontFamily: "KumbhSans-Bold",
              color: colors.text,
              fontSize: 18,
              textAlign: "center",
            }}
          >
            {title}
          </Text>
        </Pressable>
      );
    }
    return () => (
      <Pressable
        onPress={onTitlePress}
        disabled={!onTitlePress}
        hitSlop={8}
        style={{
          flex: 1,
          justifyContent: "flex-end",
          alignItems: "flex-start",
          opacity: 1,
          marginRight: 50,
        }}
      >
        <Text
          numberOfLines={1}
          style={{
            fontFamily: "KumbhSans-Bold",
            color: colors.text,
            fontSize: 20,
            textAlign: "left",
          }}
        >
          {title}
        </Text>
        {description ? (
          <Text
            numberOfLines={1}
            style={{
              marginTop: 2,
              fontFamily: "KumbhSans-Regular",
              color: colors.textSecondary,
              fontSize: 12,
              textAlign: "left",
            }}
          >
            {description}
          </Text>
        ) : null}
      </Pressable>
    );
  }, [
    multilineTitle,
    onTitlePress,
    title,
    description,
    colors.text,
    colors.textSecondary,
  ]);

  const headerRightResolved = React.useMemo(() => {
    return headerRight;
  }, [headerRight]);

  const options = React.useMemo(() => {
    return {
      headerShown: isIOS,
      headerStyle: { backgroundColor: resolvedBackgroundColor },
      headerTintColor: colors.text,
      headerBackVisible: !isIOS,
      title: multilineTitle ? undefined : title,
      headerShadowVisible: false,
      headerTitleAlign: multilineTitle ? "left" : "center",
      headerTitle: headerTitleComponent,
      headerTitleStyle: {
        fontFamily: "KumbhSans-Bold",
        color: colors.text,
        fontSize: 20,
      },
      headerLeft: headerLeftResolved,
      headerRight: headerRightResolved,
    } as const;
  }, [
    isIOS,
    resolvedBackgroundColor,
    colors.text,
    multilineTitle,
    title,
    headerTitleComponent,
    headerLeftResolved,
    headerRightResolved,
  ]);

  return (
    <>
      <Stack.Screen options={options} />

      {!isIOS ? (
        <PlatformLikeHeader
          title={title}
          description={description}
          multilineTitle={multilineTitle}
          onTitlePress={onTitlePress}
          onBackPress={onBackPress}
          backgroundColor={resolvedBackgroundColor}
          left={headerLeft ? headerLeft({ tintColor: colors.text }) : undefined}
          right={headerRight ? headerRight({ tintColor: colors.text }) : null}
        />
      ) : null}

      <StatusBar
        style={isDark ? "light" : "dark"}
        backgroundColor={resolvedBackgroundColor}
      />
    </>
  );
}
