import { CustomTextInput } from "@/components/ui/CustomInput";
import { Search, SlidersHorizontal, X } from "lucide-react-native";
import React, { useState } from "react";
import { Pressable, View } from "react-native";
import { useAppTheme } from "@/hooks/useAppTheme";

type Props = {
    value: string;
    onChangeText: (t: string) => void;
    onFilterPress?: () => void;
};

export default function SearchBar({
    value,
    onChangeText,
    onFilterPress,
}: Props) {
    const { colors } = useAppTheme();
    const [focused, setFocused] = useState(false);

    return (
        <View className="px-4 pt-2 pb-1">
            <View
                className={`h-14 w-full flex-row items-center rounded-2xl border bg-white dark:bg-[#151D30] px-4 ${
                    focused ? "border-primary dark:border-[#93A8FF]" : "border-gray-200 dark:border-[#27344E]"
                }`}
            >
                <View className="mr-3">
                    <Search size={18} color={focused ? colors.primary : colors.iconMuted} />
                </View>
                <CustomTextInput
                    value={value}
                    onChangeText={onChangeText}
                    onFocus={() => setFocused(true)}
                    onBlur={() => setFocused(false)}
                    placeholder="Search for tasks"
                    className="h-full flex-1"
                    returnKeyType="search"
                />
                {value.length > 0 ? (
                    <Pressable
                        onPress={() => onChangeText("")}
                        hitSlop={8}
                        className="ml-2 h-7 w-7 rounded-full bg-[#F3F4F6] dark:bg-[#1D263B] items-center justify-center"
                    >
                        <X size={14} color={colors.iconMuted} />
                    </Pressable>
                ) : null}
                {onFilterPress ? (
                    <Pressable
                        onPress={onFilterPress}
                        className="ml-2 h-8 w-8 rounded-full items-center justify-center bg-[#F3F4F6] dark:bg-[#1D263B]"
                        android_ripple={{ color: "#D1D5DB", borderless: true }}
                    >
                        <SlidersHorizontal size={16} color={colors.textSecondary} />
                    </Pressable>
                ) : null}
            </View>
        </View>
    );
}
