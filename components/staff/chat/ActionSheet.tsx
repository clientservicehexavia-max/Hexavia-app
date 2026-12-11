import React from "react";
import { Modal, View, Pressable, Text } from "react-native";

type Item = {
  key: string;
  label: string;
  danger?: boolean;
  onPress: () => void;
};

export default function ActionSheet({
  visible,
  onClose,
  items,
}: {
  visible: boolean;
  onClose: () => void;
  items: Item[];
}) {
  return (
    <Modal visible={visible} transparent animationType="fade">
      <Pressable onPress={onClose} className="flex-1 bg-black/40">
        <View className="absolute left-0 right-0 bottom-0 rounded-t-[28px] bg-white dark:bg-[#151D30] border-t border-gray-100 dark:border-[#243049] px-5 pt-3 pb-7">
          <View className="w-10 h-1 bg-gray-200 dark:bg-[#27344E] rounded-full self-center mb-4" />
          {items.map((it, idx) => (
            <Pressable
              key={it.key}
              onPress={() => {
                onClose();
                setTimeout(it.onPress, 0);
              }}
              className={`h-12 rounded-2xl px-4 justify-center ${idx > 0 ? "mt-2" : ""} ${it.danger ? "bg-red-50 dark:bg-red-950/50" : "bg-[#F9FAFB] dark:bg-[#1D263B] border border-gray-100 dark:border-[#27344E]"}`}
            >
              <Text
                className={`text-[15px] ${it.danger ? "text-red-600 dark:text-red-300" : "text-[#111827] dark:text-slate-50"} font-kumbhBold`}
              >
                {it.label}
              </Text>
            </Pressable>
          ))}
          <Pressable
            onPress={onClose}
            className="h-12 rounded-2xl px-4 justify-center mt-3 bg-gray-100 dark:bg-[#1D263B]"
          >
            <Text className="text-center text-[15px] text-[#374151] dark:text-slate-200 font-kumbhBold">
              Cancel
            </Text>
          </Pressable>
        </View>
      </Pressable>
    </Modal>
  );
}
