import FloatingTabBar from "@/components/ui/FloatingTabBar";
import TabButton from "@/components/ui/TabButton";
import { useAppTheme } from "@/hooks/useAppTheme";
import { Tabs, usePathname, useRouter, useSegments } from "expo-router";
import {
  ClipboardList,
  Home,
  MessageSquare,
  UserRound,
} from "lucide-react-native";
import React, { useEffect } from "react";

import { fetchChannels } from "@/redux/channels/channels.thunks";
import { selectAllChannels } from "@/redux/channels/channels.slice";
import { selectUser } from "@/redux/user/user.slice";
import { useAppDispatch, useAppSelector } from "@/store/hooks";

const PRIMARY = "#4C5FAB";
const INACTIVE = "#9CA3AF";

export default function StaffTabsLayout() {
  const router = useRouter();
  const pathname = usePathname();
  const segments = useSegments();
  const dispatch = useAppDispatch();
  const { isDark } = useAppTheme();

  // ✅ make sure channels exist so "first id" is not null
  useEffect(() => {
    dispatch(fetchChannels());
  }, [dispatch]);

  const user = useAppSelector(selectUser);
  const channels = useAppSelector(selectAllChannels);
  const linkedChannelId =
    typeof (user as any)?.linkedChannelId === "string"
      ? (user as any).linkedChannelId
      : (user as any)?.linkedChannelId?._id
        ? String((user as any).linkedChannelId._id)
        : null;
  const isChatRouteActive =
    segments.includes("chats") ||
    pathname === "/chats" ||
    pathname.startsWith("/chats/");
  const clientProjects = channels.filter((channel) =>
    Boolean(channel.clientRole),
  );
  const projectChatId =
    clientProjects.find((project) => String(project._id) === linkedChannelId)
      ?._id ||
    clientProjects[0]?._id ||
    null;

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
        name="chats/index"
        listeners={{
          tabPress: (e) => {
            e.preventDefault();
            if (projectChatId) {
              router.push({
                pathname: "/(client)/(tabs)/chats/[channelId]",
                params: { channelId: projectChatId },
              });
              return;
            }

            router.push("/(client)/(tabs)/chats");
          },
        }}
        options={{
          tabBarIcon: ({ focused }) => (
            <TabButton
              focused={focused || isChatRouteActive}
              label="Chat"
              icon={MessageSquare}
              width={75}
            />
          ),
        }}
      />

      <Tabs.Screen name="chats/[channelId]" options={{ href: null }} />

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
