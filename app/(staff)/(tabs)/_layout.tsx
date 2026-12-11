import FloatingTabBar from "@/components/ui/FloatingTabBar";
import TabButton from "@/components/ui/TabButton";
import { useAppTheme } from "@/hooks/useAppTheme";
import { selectFirstChannelId } from "@/redux/channels/channels.selectors";
import { fetchChannels } from "@/redux/channels/channels.thunks";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { Tabs, useRouter } from "expo-router";
import {
  ClipboardList,
  Home,
  MessageSquare,
  UserRound,
} from "lucide-react-native";
import React, { useEffect } from "react";

const PRIMARY = "#4C5FAB";
const INACTIVE = "#9CA3AF";

export default function StaffTabsLayout() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const { isDark } = useAppTheme();

  // ✅ make sure channels exist so "first id" is not null
  useEffect(() => {
    dispatch(fetchChannels());
  }, [dispatch]);

  const firstChannelId = useAppSelector(selectFirstChannelId);

  return (
    <Tabs
      tabBar={(props) => <FloatingTabBar {...props} />}
      screenOptions={{
        headerShown: false,
        tabBarShowLabel: false,
        tabBarHideOnKeyboard: true,
        tabBarActiveTintColor: isDark ? "#93A8FF" : PRIMARY,
        tabBarInactiveTintColor: isDark ? "#E2E8F0" : INACTIVE,
        tabBarIconStyle: {
          width: 48,
          height: 44,
        },
        tabBarItemStyle: {
          height: 62,
          justifyContent: "center",
          alignItems: "center",
          paddingVertical: 0,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          tabBarIcon: ({ focused }) => (
            <TabButton focused={focused} label="Home" icon={Home} width={75} />
          ),
        }}
      />

      <Tabs.Screen
        name="tasks/index"
        options={{
          tabBarIcon: ({ focused }) => (
            <TabButton
              focused={focused}
              label="Task"
              icon={ClipboardList}
              width={75}
            />
          ),
        }}
      />

      <Tabs.Screen
        name="chats/[channelId]"
        listeners={{
          tabPress: (e) => {
            if (!firstChannelId) return;
            e.preventDefault();
            router.push({
              pathname: "/(staff)/(tabs)/chats/[channelId]",
              params: { channelId: firstChannelId },
            });
          },
        }}
        options={{
          tabBarIcon: ({ focused }) => (
            <TabButton
              focused={focused}
              label="Chat"
              icon={MessageSquare}
              width={75}
            />
          ),
        }}
      />

      <Tabs.Screen
        name="profile/index"
        options={{
          tabBarIcon: ({ focused }) => (
            <TabButton
              focused={focused}
              label="Profile"
              icon={UserRound}
              width={75}
            />
          ),
        }}
      />
    </Tabs>
  );
}
