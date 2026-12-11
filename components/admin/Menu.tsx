import { View } from "react-native";

export default function Menu({ children }: { children: React.ReactNode }) {
  return (
    <View className="mt-2 rounded-2xl bg-white dark:bg-[#151D30] border border-gray-200 dark:border-[#27344E] overflow-hidden">
      {children}
    </View>
  );
}