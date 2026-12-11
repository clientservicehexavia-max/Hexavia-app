import { useAppTheme } from "@/hooks/useAppTheme";
import { Check, ChevronDown } from "lucide-react-native";
import React, { useMemo, useRef, useState } from "react";
import {
    Dimensions,
    Modal,
    Platform,
    Pressable,
    ScrollView,
    Text,
    View,
} from "react-native";

const IOSContextMenuButton =
    Platform.OS === "ios"
        ? (
              require("react-native-ios-context-menu") as {
                  ContextMenuButton: React.ComponentType<any>;
              }
          ).ContextMenuButton
        : null;

export type FieldSelectOption = {
    label: string;
    value: string | number;
};

type Props = {
    value?: string | number | null;
    displayValue?: string;
    placeholder?: string;
    title?: string;
    options: readonly FieldSelectOption[];
    onSelect: (value: string | number) => void;
    disabled?: boolean;
};

type AnchorRect = {
    x: number;
    y: number;
    width: number;
    height: number;
};

/** Select field that opens a native iOS UIMenu or an anchored dropdown menu on Android/Web. */
export default function FieldSelectMenu({
    value,
    displayValue,
    placeholder = "Select option",
    title,
    options,
    onSelect,
    disabled = false,
}: Props) {
    const { colors } = useAppTheme();
    const isIOS = Platform.OS === "ios";
    const triggerRef = useRef<View>(null);
    const [open, setOpen] = useState(false);
    const [anchor, setAnchor] = useState<AnchorRect | null>(null);

    const selectedOption = useMemo(
        () =>
            options.find(
                (opt) =>
                    value !== undefined &&
                    value !== null &&
                    String(opt.value) === String(value),
            ),
        [options, value],
    );

    const resolvedText = displayValue || selectedOption?.label || "";

    const menuConfig = useMemo(
        () => ({
            menuTitle: title ?? "",
            menuItems: options.map((opt) => ({
                actionKey: String(opt.value),
                actionTitle: opt.label,
                menuState:
                    value !== undefined &&
                    value !== null &&
                    String(opt.value) === String(value)
                        ? ("on" as const)
                        : ("off" as const),
            })),
        }),
        [options, title, value],
    );

    const triggerContent = (
        <View className="h-12 rounded-2xl border border-gray-200 dark:border-[#27344E] bg-[#F9FAFB] dark:bg-[#1D263B] px-3.5 flex-row items-center justify-between">
            <Text
                className={`font-kumbh text-[14px] flex-1 mr-2 ${
                    resolvedText
                        ? "text-[#111827] dark:text-slate-50"
                        : "text-[#9CA3AF] dark:text-slate-400"
                }`}
                numberOfLines={1}
            >
                {resolvedText || placeholder}
            </Text>
            <ChevronDown size={18} color={colors.primaryText} />
        </View>
    );

    if (isIOS && IOSContextMenuButton) {
        return (
            <IOSContextMenuButton
                isMenuPrimaryAction={!disabled}
                isContextMenuEnabled={!disabled}
                style={{ width: "100%" }}
                menuConfig={menuConfig}
                onPressMenuItem={({
                    nativeEvent,
                }: {
                    nativeEvent: { actionKey: string };
                }) => {
                    const matched = options.find(
                        (opt) => String(opt.value) === nativeEvent.actionKey,
                    );
                    if (matched) onSelect(matched.value);
                }}
            >
                {triggerContent}
            </IOSContextMenuButton>
        );
    }

    const openMenu = () => {
        if (disabled) return;
        if (triggerRef.current?.measureInWindow) {
            triggerRef.current.measureInWindow((x, y, width, height) => {
                setAnchor({ x, y, width, height });
                setOpen(true);
            });
        } else {
            setAnchor(null);
            setOpen(true);
        }
    };

    const windowDims = Dimensions.get("window");
    const menuMaxHeight = 280;
    const estHeight = Math.min(options.length * 46 + 16, menuMaxHeight);
    const showAbove =
        anchor !== null &&
        anchor.y + anchor.height + estHeight + 16 > windowDims.height &&
        anchor.y > estHeight + 24;

    const menuPositionStyle = anchor
        ? {
              position: "absolute" as const,
              left: Math.max(12, Math.min(anchor.x, windowDims.width - 200)),
              width: Math.max(anchor.width, 180),
              ...(showAbove
                  ? { bottom: windowDims.height - anchor.y + 6 }
                  : { top: anchor.y + anchor.height + 6 }),
          }
        : undefined;

    return (
        <>
            <Pressable
                ref={triggerRef}
                onPress={openMenu}
                disabled={disabled}
                style={{ opacity: disabled ? 0.6 : 1 }}
            >
                {triggerContent}
            </Pressable>

            <Modal
                visible={open}
                transparent
                animationType="fade"
                onRequestClose={() => setOpen(false)}
            >
                <Pressable
                    onPress={() => setOpen(false)}
                    className={`flex-1 bg-black/20 ${
                        anchor ? "" : "justify-center px-6"
                    }`}
                >
                    <View
                        className="rounded-2xl bg-white dark:bg-[#151D30] border border-gray-200 dark:border-[#27344E] overflow-hidden"
                        style={[
                            menuPositionStyle,
                            {
                                maxHeight: menuMaxHeight,
                                shadowColor: "#000",
                                shadowOpacity: 0.16,
                                shadowRadius: 14,
                                shadowOffset: { width: 0, height: 6 },
                                elevation: 8,
                            },
                        ]}
                    >
                        {title ? (
                            <View className="px-4 py-2.5 border-b border-gray-100 dark:border-[#243049]">
                                <Text className="font-kumbhBold text-[12px] uppercase tracking-wider text-[#6B7280] dark:text-slate-400">
                                    {title}
                                </Text>
                            </View>
                        ) : null}
                        <ScrollView
                            bounces={false}
                            showsVerticalScrollIndicator={true}
                        >
                            {options.map((opt, idx) => {
                                const isSelected =
                                    value !== undefined &&
                                    value !== null &&
                                    String(opt.value) === String(value);

                                return (
                                    <React.Fragment key={String(opt.value)}>
                                        {idx > 0 ? (
                                            <View className="h-[1px] bg-gray-100 dark:bg-[#243049] mx-3" />
                                        ) : null}
                                        <Pressable
                                            onPress={() => {
                                                setOpen(false);
                                                onSelect(opt.value);
                                            }}
                                            className={`flex-row items-center justify-between px-4 py-3 ${
                                                isSelected
                                                    ? "bg-[#EEF2FF] dark:bg-[#1E2949]"
                                                    : "active:bg-gray-50 dark:active:bg-[#1D263B]"
                                            }`}
                                        >
                                            <Text
                                                className={`font-kumbh text-[14px] flex-1 pr-2 ${
                                                    isSelected
                                                        ? "font-kumbhBold text-[#4C5FAB] dark:text-[#93A8FF]"
                                                        : "text-[#111827] dark:text-slate-100"
                                                }`}
                                                numberOfLines={1}
                                            >
                                                {opt.label}
                                            </Text>
                                            {isSelected ? (
                                                <Check
                                                    size={16}
                                                    color={colors.primaryText}
                                                />
                                            ) : null}
                                        </Pressable>
                                    </React.Fragment>
                                );
                            })}
                        </ScrollView>
                    </View>
                </Pressable>
            </Modal>
        </>
    );
}

