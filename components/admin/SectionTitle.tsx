import clsx from "clsx";
import { Text } from "react-native";

export default function SectionTitle({
    children,
    className,
}: {
    children: React.ReactNode;
    className?: string;
}) {
    return (
        <Text
            className={clsx(
                "text-base font-kumbhBold text-[#111827] dark:text-slate-50",
                className,
            )}
        >
            {children}
        </Text>
    );
}
