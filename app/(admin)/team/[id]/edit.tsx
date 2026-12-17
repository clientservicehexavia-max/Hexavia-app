// app/(admin)/team/[id]/edit.tsx
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useEffect, useMemo, useState } from "react";
import {
    KeyboardAvoidingView,
    Platform,
    Pressable,
    ScrollView,
    Text,
    TextInput,
    View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import DatePickerModal from "@/components/admin/DatePickerModal";
import Field from "@/components/admin/Field";
import OptionSheet from "@/components/common/OptionSheet";
import PlatformAdaptiveHeader from "@/components/common/PlatformAdaptiveHeader";
import HexButton from "@/components/ui/HexButton";
import { showError } from "@/components/ui/toast";
import { selectAdminUsers } from "@/redux/admin/admin.slice";
import { fetchAdminUsers, updateAdminUser } from "@/redux/admin/admin.thunks";
import type { AdminUser, LineManagerSummary } from "@/redux/admin/admin.types";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { birthdayInputFromDate, birthdayPickerDate } from "@/utils/birthday";
import { CalendarDays, ChevronDown, X } from "lucide-react-native";

function resolveLineManagerId(
    value?: string | LineManagerSummary | null,
): string | null {
    if (!value) return null;
    if (typeof value === "object") {
        return value._id ? String(value._id) : null;
    }
    const trimmed = String(value).trim();
    return trimmed ? trimmed : null;
}

function formatTeamRole(role?: string) {
    if (!role) return "Staff";
    if (role.toLowerCase() === "super-admin") return "Super Admin";
    if (role.toLowerCase() === "clientservice") return "Client Service";
    return role.charAt(0).toUpperCase() + role.slice(1);
}

export default function EditStaff() {
    const router = useRouter();
    const dispatch = useAppDispatch();
    const isIOS = Platform.OS === "ios";

    const { id } = useLocalSearchParams<{ id: string }>();
    const userId = String(id ?? "");
    const users = useAppSelector(selectAdminUsers);

    useEffect(() => {
        if (users.length === 0) {
            dispatch(fetchAdminUsers(undefined));
        }
    }, [dispatch, users.length]);

    const existing = users.find((u) => u._id === userId);
    const [fullname, setFullname] = useState(existing?.fullname ?? "");
    const [username, setUsername] = useState(existing?.username ?? "");
    const [email, setEmail] = useState(existing?.email ?? "");
    const [dateOfBirth, setDateOfBirth] = useState(
        existing?.dateOfBirth ? String(existing.dateOfBirth) : "",
    );
    const [lineManagerId, setLineManagerId] = useState<string | null>(() =>
        resolveLineManagerId(existing?.lineManager),
    );
    const [birthdayPickerVisible, setBirthdayPickerVisible] = useState(false);
    const [lineManagerPickerVisible, setLineManagerPickerVisible] =
        useState(false);

    useEffect(() => {
        if (existing) {
            setFullname(existing.fullname ?? "");
            setUsername(existing.username ?? "");
            setEmail(existing.email ?? "");
            setDateOfBirth(
                existing.dateOfBirth ? String(existing.dateOfBirth) : "",
            );
            setLineManagerId(resolveLineManagerId(existing.lineManager));
        }
    }, [existing]);

    const lineManagerCandidates = useMemo(() => {
        return users
            .filter(
                (u: AdminUser) =>
                    String(u._id) !== userId &&
                    String(u.role || "").toLowerCase() !== "client" &&
                    !u.isSuspended &&
                    !u.suspended,
            )
            .sort((a, b) =>
                String(a.fullname || a.username || a.email || "").localeCompare(
                    String(b.fullname || b.username || b.email || ""),
                ),
            );
    }, [users, userId]);

    const selectedLineManager = useMemo(() => {
        if (!lineManagerId) return null;
        const matched = users.find((u) => String(u._id) === lineManagerId);
        if (matched) return matched;
        if (
            existing?.lineManager &&
            typeof existing.lineManager === "object" &&
            String(existing.lineManager._id) === lineManagerId
        ) {
            return existing.lineManager;
        }
        return null;
    }, [existing?.lineManager, lineManagerId, users]);

    const lineManagerOptions = useMemo(
        () => [
            { label: "None (Unassigned)", value: "" },
            ...lineManagerCandidates.map((member) => ({
                label: `${member.fullname || member.username || member.email} · ${formatTeamRole(member.role)}`,
                value: member._id,
            })),
        ],
        [lineManagerCandidates],
    );

    const onSave = async () => {
        if (!fullname.trim()) return showError("Full name is required");
        if (!username.trim()) return showError("Username is required");
        if (!email.trim()) return showError("Email is required");

        try {
            await dispatch(
                updateAdminUser({
                    userId,
                    fullname: fullname.trim(),
                    username: username.trim(),
                    email: email.trim().toLowerCase(),
                    dateOfBirth: dateOfBirth || null,
                    lineManager: lineManagerId || null,
                }),
            ).unwrap();

            router.back();
        } catch {
            // Toasts are handled by the thunk.
        }
    };

    return (
        <SafeAreaView
            edges={
                isIOS ? ["left", "right"] : ["top", "left", "right", "bottom"]
            }
            className="flex-1 bg-white px-4"
        >
            <PlatformAdaptiveHeader title="Edit Team Member" />

            <KeyboardAvoidingView
                className="flex-1"
                behavior={Platform.select({
                    ios: "padding",
                    android: "height",
                })}
            >
                <ScrollView
                    className="flex-1"
                    contentContainerClassName="pb-10 pt-4"
                    keyboardShouldPersistTaps="handled"
                >
                    <Field label="Full name">
                        <TextInput
                            placeholder="Enter full name"
                            placeholderTextColor="#9CA3AF"
                            value={fullname}
                            onChangeText={setFullname}
                            className="bg-gray-200 rounded-2xl px-4 py-4 font-kumbh text-text"
                            autoCapitalize="words"
                        />
                    </Field>

                    <Field label="Username">
                        <TextInput
                            placeholder="Enter username"
                            placeholderTextColor="#9CA3AF"
                            value={username}
                            onChangeText={setUsername}
                            className="bg-gray-200 rounded-2xl px-4 py-4 font-kumbh text-text"
                            autoCapitalize="none"
                        />
                    </Field>

                    <Field label="Email">
                        <TextInput
                            placeholder="Enter email"
                            placeholderTextColor="#9CA3AF"
                            value={email}
                            onChangeText={setEmail}
                            className="bg-gray-200 rounded-2xl px-4 py-4 font-kumbh text-text"
                            keyboardType="email-address"
                            autoCapitalize="none"
                        />
                    </Field>

                    <Field label="Date of birth">
                        <Pressable
                            onPress={() => setBirthdayPickerVisible(true)}
                            className="flex-row items-center justify-between rounded-2xl bg-gray-200 px-4 py-4"
                        >
                            <Text className="font-kumbh text-text">
                                {dateOfBirth.length === 0
                                    ? "Select date of birth"
                                    : new Date(
                                          dateOfBirth,
                                      ).toLocaleDateString()}
                            </Text>
                            <CalendarDays size={18} color="#6B7280" />
                        </Pressable>
                    </Field>

                    <Field label="Line manager">
                        <Pressable
                            onPress={() => setLineManagerPickerVisible(true)}
                            className="flex-row items-center justify-between rounded-2xl bg-gray-200 px-4 py-4"
                        >
                            <View className="flex-1 mr-3">
                                <Text
                                    className={`font-kumbh ${
                                        selectedLineManager
                                            ? "text-text"
                                            : "text-[#6B7280]"
                                    }`}
                                    numberOfLines={1}
                                >
                                    {selectedLineManager
                                        ? selectedLineManager.fullname ||
                                          selectedLineManager.username ||
                                          selectedLineManager.email
                                        : "Select line manager (None)"}
                                </Text>
                                {selectedLineManager?.role ? (
                                    <Text className="font-kumbh text-[12px] text-[#6B7280] mt-0.5">
                                        {formatTeamRole(
                                            selectedLineManager.role,
                                        )}
                                    </Text>
                                ) : null}
                            </View>
                            <View className="flex-row items-center gap-2">
                                {lineManagerId ? (
                                    <Pressable
                                        onPress={(e) => {
                                            e.stopPropagation();
                                            setLineManagerId(null);
                                        }}
                                        hitSlop={8}
                                        accessibilityLabel="Clear line manager"
                                        className="h-7 w-7 rounded-full bg-gray-300 items-center justify-center"
                                    >
                                        <X size={14} color="#374151" />
                                    </Pressable>
                                ) : null}
                                <ChevronDown size={18} color="#6B7280" />
                            </View>
                        </Pressable>
                    </Field>

                    <HexButton title="Save" onPress={onSave} />
                    <DatePickerModal
                        visible={birthdayPickerVisible}
                        value={birthdayPickerDate(dateOfBirth || undefined)}
                        maximumDate={new Date()}
                        onCancel={() => setBirthdayPickerVisible(false)}
                        onDone={() => setBirthdayPickerVisible(false)}
                        onDateChange={(date) => {
                            setDateOfBirth(birthdayInputFromDate(date));
                            setBirthdayPickerVisible(false);
                        }}
                    />
                    <OptionSheet
                        visible={lineManagerPickerVisible}
                        onClose={() => setLineManagerPickerVisible(false)}
                        onSelect={(value) => {
                            const next = String(value || "").trim();
                            setLineManagerId(next ? next : null);
                        }}
                        title="Assign Line Manager"
                        options={lineManagerOptions}
                        selectedValue={lineManagerId ?? ""}
                        searchable
                        searchPlaceholder="Search team member..."
                        emptyText="No eligible team members found"
                    />
                </ScrollView>
            </KeyboardAvoidingView>
        </SafeAreaView>
    );
}
