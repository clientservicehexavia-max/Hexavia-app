import FloatingTabBar from "@/components/ui/FloatingTabBar";
import TabButton from "@/components/ui/TabButton";
import { useAppTheme } from "@/hooks/useAppTheme";
import { RootState } from "@/store";
import { useAppSelector } from "@/store/hooks";
import { canAccessTeamManagement } from "@/utils/roles";
import { Tabs } from "expo-router";
import {
  FolderKanban,
  Home,
  UserRound,
  Users,
  UsersRound,
} from "lucide-react-native";
import { default as React } from "react";

const PRIMARY = "#4C5FAB";
const INACTIVE = "#9CA3AF";

export default function AdminTabsLayout() {
  const { isDark } = useAppTheme();
  const role = useAppSelector(
    (s: RootState) => s.auth.user?.role ?? s.user.user?.role,
  );
  const showTeamTab = canAccessTeamManagement(role);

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
            <TabButton focused={focused} label="Home" icon={Home} />
          ),
        }}
      />

      <Tabs.Screen
        name="client"
        options={{
          tabBarIcon: ({ focused }) => (
            <TabButton focused={focused} label="Client" icon={Users} />
          ),
        }}
      />

      <Tabs.Screen
        name="team"
        options={{
          href: showTeamTab ? undefined : null,
          tabBarIcon: ({ focused }) => (
            <TabButton focused={focused} label="Team" icon={UsersRound} />
          ),
        }}
      />

      <Tabs.Screen
        name="project"
        options={{
          tabBarIcon: ({ focused }) => (
            <TabButton focused={focused} label="Project" icon={FolderKanban} />
          ),
        }}
      />

      <Tabs.Screen
        name="profile"
        options={{
          tabBarIcon: ({ focused }) => (
            <TabButton focused={focused} label="Profile" icon={UserRound} />
          ),
        }}
      />
    </Tabs>
  );
}
