import { useAppTheme } from "@/hooks/useAppTheme";
import clsx from "clsx";
import { ChevronDown } from "lucide-react-native";
import { Pressable, Text } from "react-native";

export default function Dropdown({
  value,
  open,
  onToggle,
}: {
  value: string;
  open: boolean;
  onToggle: () => void;
}) {
  const { colors } = useAppTheme();

  return (
    <Pressable
      onPress={onToggle}
      className={clsx(
        "flex-row items-center justify-between rounded-2xl border border-gray-200 dark:border-[#27344E] bg-[#F9FAFB] dark:bg-[#1D263B] px-4 py-3.5",
      )}
    >
      <Text className="font-kumbh text-[15px] text-[#111827] dark:text-slate-50">
        {value}
      </Text>
      <ChevronDown size={18} color={colors.iconMuted} />
    </Pressable>
  );
}
