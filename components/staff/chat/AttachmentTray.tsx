import { useAppTheme } from "@/hooks/useAppTheme";
import type { AttachmentKind } from "@/types/chat";
import {
  Camera,
  FileAudio,
  FileText,
  Image as ImageIcon,
} from "lucide-react-native";
import React from "react";
import { Pressable, Text, View } from "react-native";

const items: { key: AttachmentKind; label: string; Icon: any }[] = [
  { key: "gallery", label: "Gallery", Icon: ImageIcon },
  { key: "audio", label: "Audio", Icon: FileAudio },
  { key: "camera", label: "Camera", Icon: Camera },
  { key: "document", label: "Document", Icon: FileText },
];

export default function AttachmentTray({
  onPick,
}: {
  onPick: (kind: AttachmentKind) => void;
}) {
  const { colors } = useAppTheme();

  return (
    <View className="mx-3 mb-2 px-4 pt-4 pb-3 rounded-[24px] bg-white dark:bg-[#151D30] border border-gray-100 dark:border-[#243049]">
      <View className="flex-row items-center justify-between mb-2">
        {items.map(({ key, label, Icon }) => (
          <Pressable
            key={key}
            onPress={() => onPick(key)}
            className="items-center justify-center flex-1"
          >
            <View className="h-14 w-14 rounded-2xl bg-[#EEF2FF] dark:bg-[#1E2949] items-center justify-center mb-1.5">
              <Icon size={21} color={colors.primaryText} />
            </View>
            <Text className="font-kumbhBold text-[#374151] dark:text-slate-200 text-[12px]">
              {label}
            </Text>
          </Pressable>
        ))}
      </View>
      <Text className="font-kumbh text-[11px] text-[#9CA3AF] dark:text-slate-400 mt-1 text-center">
        Share a photo, video, audio, or file.
      </Text>
    </View>
  );
}
