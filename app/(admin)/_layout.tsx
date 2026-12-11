import AuthGate from "@/components/AuthGate";
import { useAppTheme } from "@/hooks/useAppTheme";
import { RootState } from "@/store";
import { useAppSelector } from "@/store/hooks";
import {
    canAccessFinanceManagement,
    canAccessHbcMembers,
    canAccessTeamManagement,
    isAdminLikeRole,
} from "@/utils/roles";
import { Stack, router, usePathname } from "expo-router";
import { StatusBar } from "expo-status-bar";
import React, { useEffect } from "react";
import { View } from "react-native";

export default function AdminLayout() {
    const { isDark, colors } = useAppTheme();
    const role = useAppSelector((s: RootState) => s.auth.user?.role);
    const pathname = usePathname();

    useEffect(() => {
        const currentPath = String(pathname || "");
        const hasAdminSegment = currentPath.includes("/(admin)");
        if (!hasAdminSegment) return;

        const isTeamRoute = currentPath.includes("/team");
        const isFinanceRoute = currentPath.includes("/finance");
        const isHbcRoute = currentPath.includes("/hbc");
        const isBirthdayRoute = currentPath.includes("/birthdays");

        if (isBirthdayRoute && !isAdminLikeRole(role)) {
            router.replace("/(admin)/(tabs)");
            return;
        }

        if (isTeamRoute && !canAccessTeamManagement(role)) {
            router.replace("/(admin)/(tabs)");
            return;
        }

        if (isFinanceRoute && !canAccessFinanceManagement(role)) {
            router.replace("/(admin)/(tabs)");
            return;
        }

        if (isHbcRoute && !canAccessHbcMembers(role)) {
            router.replace("/(admin)/(tabs)");
        }
    }, [pathname, role]);

    return (
        <>
            <StatusBar style={isDark ? "light" : "dark"} />
            <AuthGate>
                <View style={{ flex: 1, backgroundColor: colors.canvas }}>
                    <Stack
                        screenOptions={{
                            headerShown: false,
                            contentStyle: { backgroundColor: colors.canvas },
                            animation: "ios_from_right",
                        }}
                    />
                </View>
            </AuthGate>
        </>
    );
}
