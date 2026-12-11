import { useAppTheme } from "@/hooks/useAppTheme";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  MoreVertical,
} from "lucide-react-native";
import React, { useMemo, useState } from "react";
import {
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const IOSContextMenuButton =
  Platform.OS === "ios"
    ? (
        require("react-native-ios-context-menu") as {
          ContextMenuButton: React.ComponentType<any>;
        }
      ).ContextMenuButton
    : null;

export type HeaderMenuItem = {
  key: string;
  title: string;
  sfSymbol?: string;
  icon?: React.ReactNode;
  destructive?: boolean;
  checked?: boolean;
  section?: string;
  onPress?: () => void;
  children?: HeaderMenuItem[];
};

type Props = {
  items: HeaderMenuItem[];
  tintColor?: string;
  wrapperClassName?: string;
  badgeCount?: number;
};

function buildIOSMenuElements(items: HeaderMenuItem[]): any[] {
  const hasSections = items.some((item) => Boolean(item.section));
  if (!hasSections) {
    return items.map((item) => {
      if (item.children?.length) {
        return {
          type: "menu",
          menuTitle: item.title,
          ...(item.sfSymbol
            ? {
                icon: {
                  type: "IMAGE_SYSTEM",
                  imageValue: { systemName: item.sfSymbol },
                },
              }
            : {}),
          menuItems: buildIOSMenuElements(item.children),
        };
      }
      return {
        actionKey: item.key,
        actionTitle: item.title,
        ...(item.checked !== undefined
          ? { menuState: item.checked ? "on" : "off" }
          : {}),
        ...(item.destructive
          ? { menuAttributes: ["destructive" as const] }
          : {}),
        ...(item.sfSymbol
          ? {
              icon: {
                type: "IMAGE_SYSTEM",
                imageValue: { systemName: item.sfSymbol },
              },
            }
          : {}),
      };
    });
  }

  // Group items by section so UIMenu renders inline labeled sections natively.
  const groups: { section: string; items: HeaderMenuItem[] }[] = [];
  for (const item of items) {
    const sectionName = item.section ?? "";
    const last = groups[groups.length - 1];
    if (last && last.section === sectionName) {
      last.items.push(item);
    } else {
      groups.push({ section: sectionName, items: [item] });
    }
  }

  return groups.map((group) => ({
    type: "menu",
    menuTitle: group.section,
    menuOptions: ["displayInline" as const],
    menuItems: buildIOSMenuElements(
      group.items.map(({ section: _section, ...rest }) => rest),
    ),
  }));
}

function findMenuItemByKey(
  items: HeaderMenuItem[],
  key: string,
): HeaderMenuItem | undefined {
  for (const item of items) {
    if (item.key === key) return item;
    if (item.children?.length) {
      const match = findMenuItemByKey(item.children, key);
      if (match) return match;
    }
  }
  return undefined;
}

/** Ellipsis overflow button presenting a native iOS UIMenu or an anchored dropdown menu on Android/Web. */
export default function HeaderOverflowMenu({
  items,
  tintColor,
  wrapperClassName,
  badgeCount,
}: Props) {
  const { colors } = useAppTheme();
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState(false);
  const [submenuStack, setSubmenuStack] = useState<HeaderMenuItem[]>([]);
  const isIOS = Platform.OS === "ios";

  const menuConfig = useMemo(
    () => ({
      menuTitle: "",
      menuItems: buildIOSMenuElements(items),
    }),
    [items],
  );

  const closeMenu = () => {
    setOpen(false);
    setSubmenuStack([]);
  };

  const activeSubmenu = submenuStack[submenuStack.length - 1] ?? null;
  const visibleItems = activeSubmenu?.children ?? items;
  const hasBadge = typeof badgeCount === "number" && badgeCount > 0;

  const trigger = (
    <View className="w-10 h-10 rounded-full items-center justify-center relative">
      <MoreVertical size={24} color={tintColor ?? colors.text} />
      {hasBadge ? (
        <View
          pointerEvents="none"
          className="absolute top-1 right-1 min-w-[16px] h-[16px] px-1 rounded-full items-center justify-center"
          style={{ backgroundColor: colors.primary }}
        >
          <Text className="font-kumbhBold text-[10px] leading-[12px] text-white">
            {badgeCount > 9 ? "9+" : badgeCount}
          </Text>
        </View>
      ) : null}
    </View>
  );

  if (isIOS && IOSContextMenuButton) {
    return (
      <View className={wrapperClassName}>
        <IOSContextMenuButton
          isMenuPrimaryAction
          style={{ width: 40, height: 40 }}
          menuConfig={menuConfig}
          onPressMenuItem={({
            nativeEvent,
          }: {
            nativeEvent: { actionKey: string };
          }) => {
            const target = findMenuItemByKey(items, nativeEvent.actionKey);
            target?.onPress?.();
          }}
        >
          {trigger}
        </IOSContextMenuButton>
      </View>
    );
  }

  return (
    <View className={wrapperClassName}>
      <Pressable
        onPress={() => {
          setSubmenuStack([]);
          setOpen(true);
        }}
        hitSlop={8}
      >
        {trigger}
      </Pressable>

      <Modal
        visible={open}
        transparent
        animationType="fade"
        onRequestClose={closeMenu}
      >
        <Pressable onPress={closeMenu} className="flex-1 bg-black/15">
          <View
            className="absolute right-3 min-w-[216px] max-w-[260px] rounded-2xl bg-white dark:bg-[#151D30] border border-gray-200 dark:border-[#27344E] py-1.5 overflow-hidden"
            style={{
              top: insets.top + 54,
              shadowColor: "#000",
              shadowOpacity: 0.16,
              shadowRadius: 14,
              shadowOffset: { width: 0, height: 6 },
              elevation: 8,
            }}
          >
            {activeSubmenu ? (
              <Pressable
                onPress={() => setSubmenuStack((prev) => prev.slice(0, -1))}
                className="flex-row items-center gap-2 px-3.5 py-2.5 border-b border-gray-100 dark:border-[#243049] active:bg-gray-100 dark:active:bg-[#1D263B]"
              >
                <ChevronLeft size={16} color={colors.iconMuted} />
                <Text
                  className="flex-1 text-[14px] font-kumbhBold text-[#111827] dark:text-slate-50"
                  numberOfLines={1}
                >
                  {activeSubmenu.title}
                </Text>
              </Pressable>
            ) : null}

            <ScrollView style={{ maxHeight: 360 }} bounces={false}>
              {visibleItems.map((item, idx) => {
                const prevSection =
                  idx > 0 ? visibleItems[idx - 1]?.section : undefined;
                const showSectionHeader =
                  Boolean(item.section) && item.section !== prevSection;
                const hasChildren = Boolean(item.children?.length);

                return (
                  <React.Fragment key={item.key}>
                    {idx > 0 && !showSectionHeader ? (
                      <View className="h-[1px] bg-gray-100 dark:bg-[#243049] mx-3" />
                    ) : null}
                    {showSectionHeader ? (
                      <View
                        className={
                          idx > 0
                            ? "border-t border-gray-100 dark:border-[#243049] px-4 pt-2.5 pb-1"
                            : "px-4 pt-2 pb-1"
                        }
                      >
                        <Text className="text-[10px] font-kumbhBold uppercase tracking-wider text-[#6B7280] dark:text-slate-400">
                          {item.section}
                        </Text>
                      </View>
                    ) : null}
                    <Pressable
                      onPress={() => {
                        if (hasChildren) {
                          setSubmenuStack((prev) => [...prev, item]);
                          return;
                        }
                        closeMenu();
                        item.onPress?.();
                      }}
                      className="flex-row items-center gap-3 px-4 py-3 active:bg-gray-100 dark:active:bg-[#1D263B]"
                    >
                      {item.icon}
                      <Text
                        className={`flex-1 text-[15px] font-kumbhBold ${
                          item.destructive
                            ? "text-red-600 dark:text-red-300"
                            : item.checked
                              ? "text-[#4C5FAB] dark:text-[#93A8FF]"
                              : "text-[#111827] dark:text-slate-50"
                        }`}
                        numberOfLines={1}
                      >
                        {item.title}
                      </Text>
                      {hasChildren ? (
                        <ChevronRight size={16} color={colors.iconMuted} />
                      ) : item.checked ? (
                        <Check size={16} color={colors.primary} />
                      ) : null}
                    </Pressable>
                  </React.Fragment>
                );
              })}
            </ScrollView>
          </View>
        </Pressable>
      </Modal>
    </View>
  );
}
