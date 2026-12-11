import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useEffect } from "react";
import { Text } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export default function ClientProjectDetails() {
    const { channelId } = useLocalSearchParams<{ channelId: string }>();
    const router = useRouter();

    useEffect(() => {
        if (!channelId) return;

        router.replace({
            pathname: "/(client)/(tabs)/chats/[channelId]",
            params: { channelId },
        });
    }, [channelId, router]);

    return (
        <SafeAreaView className="flex-1 items-center justify-center bg-[#F5F7FB] dark:bg-[#0B1120]">
            <Text className="text-[#6B7280] dark:text-slate-400 font-kumbh">Loading project…</Text>
        </SafeAreaView>
    );
}
