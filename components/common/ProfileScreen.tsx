import { api } from "@/api/axios";
import ThemeModeSelector from "@/components/common/ThemeModeSelector";
import CustomTextInput from "@/components/ui/CustomInput";
import { useAppTheme } from "@/hooks/useAppTheme";
import { logout } from "@/redux/auth/auth.slice";
import { resetChat } from "@/redux/chat/chat.slice";
import { selectPhase, selectUser } from "@/redux/user/user.slice";
import { fetchProfile, updateProfile } from "@/redux/user/user.thunks";
import { clearPendingUpdate, getPendingUpdate } from "@/storage/appUpdate";
import { clearToken, clearUser } from "@/storage/auth";
import { useAppDispatch } from "@/store/hooks";
import { useFocusEffect, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import * as Updates from "expo-updates";
import {
  ArrowUpCircle,
  AtSign,
  LogOut,
  Mail,
  Pencil,
  Phone,
  ShieldCheck,
  Trash2,
  User as UserIcon,
} from "lucide-react-native";
import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useSelector } from "react-redux";

type Props = {
  editRoute:
    | "/(admin)/profile/edit"
    | "/(staff)/profile/edit"
    | "/(client)/profile/edit";
  showPendingUpdate?: boolean;
  resetChatOnLogout?: boolean;
  allowDeleteAccount?: boolean;
};

function getInitials(name?: string | null) {
  const parts = String(name ?? "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function formatRole(role?: string | null) {
  const value = String(role ?? "").trim();
  if (!value) return "Member";
  return value
    .split(/[-_\s]+/)
    .filter(Boolean)
    .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
    .join(" ");
}

function DetailRow({
  icon,
  label,
  value,
  withBorder = true,
}: {
  icon: React.ReactNode;
  label: string;
  value?: string | null;
  withBorder?: boolean;
}) {
  return (
    <View
      className={`flex-row items-center justify-between px-4 py-3.5 ${
        withBorder ? "border-b border-gray-100 dark:border-[#243049]" : ""
      }`}
    >
      <View className="flex-row items-center">
        <View className="mr-3 h-9 w-9 items-center justify-center rounded-xl bg-[#EEF2FF] dark:bg-[#1E2949]">
          {icon}
        </View>
        <Text className="font-kumbh text-[14px] text-[#6B7280] dark:text-slate-400">
          {label}
        </Text>
      </View>

      <Text
        className="ml-4 max-w-[205px] text-right font-kumbhBold text-[14px] text-[#111827] dark:text-slate-50"
        numberOfLines={1}
      >
        {value || "—"}
      </Text>
    </View>
  );
}

export default function ProfileScreen({
  editRoute,
  showPendingUpdate = false,
  resetChatOnLogout = false,
  allowDeleteAccount = false,
}: Props) {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const { isDark, colors } = useAppTheme();
  const user = useSelector(selectUser);
  const phase = useSelector(selectPhase);

  const [refreshing, setRefreshing] = useState(false);
  const [pending, setPending] = useState<any | null>(null);

  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deletePassword, setDeletePassword] = useState("");
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await dispatch(fetchProfile());
    setRefreshing(false);
  }, [dispatch]);

  useFocusEffect(
    useCallback(() => {
      if (!user) dispatch(fetchProfile());
    }, [dispatch, user]),
  );

  useEffect(() => {
    if (!showPendingUpdate) return;
    let mounted = true;
    (async () => {
      const p = await getPendingUpdate();
      if (!mounted) return;
      setPending(p);
    })();
    return () => {
      mounted = false;
    };
  }, [showPendingUpdate]);

  const avatarUri = user?.profilePicture || undefined;
  const roleLabel = formatRole(user?.role);
  const channelLabel =
    (user as any)?.channel?.name ||
    (user as any)?.channelName ||
    (user as any)?.channel ||
    user?.channelCode ||
    user?.linkedProjectCode ||
    "";
  const phone = (user as any)?.phoneNumber || (user as any)?.phone || "";
  const isSuspended = Boolean((user as any)?.isSuspended);

  const logoutHandler = useCallback(async () => {
    try {
      await dispatch(updateProfile({ expoPushToken: null, silent: true }));
    } catch {}

    dispatch(logout());
    if (resetChatOnLogout) {
      dispatch({ type: "chat/disconnect" });
      dispatch(resetChat());
    }
    clearToken();
    clearUser();
    router.replace("/(auth)/login");
  }, [dispatch, resetChatOnLogout, router]);

  const onLogOut = useCallback(() => {
    Alert.alert("Logout", "Are you sure you want to logout?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Logout",
        style: "destructive",
        onPress: logoutHandler,
      },
    ]);
  }, [logoutHandler]);

  const applyPending = useCallback(async () => {
    if (!pending) return;
    try {
      if (
        pending.ota &&
        Updates?.fetchUpdateAsync &&
        Updates?.reloadAsync
      ) {
        await Updates.fetchUpdateAsync();
        try {
          await clearPendingUpdate();
        } catch {}
        setPending(null);
        await Updates.reloadAsync();
        return;
      }

      if (pending.storeUrl) {
        const can = await Linking.canOpenURL(pending.storeUrl);
        if (can) {
          await Linking.openURL(pending.storeUrl);
          try {
            await clearPendingUpdate();
          } catch {}
          setPending(null);
        }
      }
    } catch {}
  }, [pending]);

  const openDeleteModal = useCallback(() => {
    setDeleteError(null);
    setDeletePassword("");
    setShowDeleteModal(true);
  }, []);

  const closeDeleteModal = useCallback(() => {
    if (deleting) return;
    setShowDeleteModal(false);
    setDeletePassword("");
    setDeleteError(null);
  }, [deleting]);

  const handleConfirmDelete = useCallback(async () => {
    if (!deletePassword.trim()) {
      setDeleteError("Please enter your password.");
      return;
    }

    try {
      setDeleting(true);
      setDeleteError(null);

      await api.delete("/account", {
        data: { password: deletePassword.trim() },
      });

      closeDeleteModal();

      Alert.alert(
        "Account deleted",
        "Your account has been deleted successfully.",
        [
          {
            text: "OK",
            onPress: logoutHandler,
          },
        ],
      );
    } catch (err: any) {
      const message =
        err?.response?.data?.message ||
        err?.response?.data?.error ||
        err?.message ||
        "Something went wrong. Please try again.";
      setDeleteError(message);
    } finally {
      setDeleting(false);
    }
  }, [deletePassword, closeDeleteModal, logoutHandler]);

  return (
    <SafeAreaView
      className="flex-1 bg-[#F5F7FB] dark:bg-[#0B1120]"
      edges={["top"]}
    >
      <StatusBar style={isDark ? "light" : "dark"} />

      {/* Top Header */}
      <View className="flex-row items-center justify-between px-5 pt-4 pb-2">
        <View>
          <Text className="font-kumbhBold text-2xl text-[#111827] dark:text-slate-50">
            Profile
          </Text>
          <Text className="mt-0.5 font-kumbh text-xs text-[#6B7280] dark:text-slate-400">
            Account details & preferences
          </Text>
        </View>
        <Pressable
          onPress={() => router.push(editRoute)}
          className="flex-row items-center gap-1.5 rounded-full border border-gray-200 dark:border-[#27344E] bg-white dark:bg-[#151D30] px-3.5 py-2 active:opacity-80"
        >
          <Pencil size={14} color={colors.primary} />
          <Text className="font-kumbhBold text-xs text-primary dark:text-[#93A8FF]">
            Edit
          </Text>
        </Pressable>
      </View>

      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingBottom: 28 }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.primary}
          />
        }
      >
        {/* Centered Identity Card */}
        <View className="mx-4 mt-2 items-center rounded-[26px] border border-gray-100 dark:border-[#243049] bg-white dark:bg-[#151D30] px-5 py-6">
          <View className="relative">
            <View className="h-20 w-20 overflow-hidden rounded-full bg-[#EEF2FF] dark:bg-[#1E2949] items-center justify-center">
              {avatarUri ? (
                <Image
                  source={{ uri: avatarUri }}
                  className="h-20 w-20"
                  resizeMode="cover"
                />
              ) : (
                <Text className="font-kumbhBold text-2xl text-[#4C5FAB] dark:text-[#93A8FF]">
                  {getInitials(user?.fullname || user?.username)}
                </Text>
              )}
            </View>
            <View
              className={`absolute bottom-0.5 right-0.5 h-4 w-4 rounded-full border-2 border-white dark:border-[#151D30] ${
                isSuspended ? "bg-red-500" : "bg-emerald-500"
              }`}
            />
          </View>

          <Text
            className="mt-3.5 text-center font-kumbhBold text-xl text-[#111827] dark:text-slate-50"
            numberOfLines={2}
          >
            {user?.fullname || "Unnamed User"}
          </Text>

          <Text
            className="mt-0.5 text-center font-kumbh text-sm text-[#6B7280] dark:text-slate-400"
            numberOfLines={1}
          >
            @{user?.username || "username"}
          </Text>

          <View className="mt-3 flex-row flex-wrap items-center justify-center gap-2">
            <View className="flex-row items-center rounded-full bg-[#EEF2FF] dark:bg-[#1E2949] px-3 py-1">
              <ShieldCheck size={13} color={colors.primary} />
              <Text className="ml-1.5 font-kumbhBold text-xs text-primary dark:text-[#93A8FF]">
                {roleLabel}
              </Text>
            </View>

            {!!channelLabel && (
              <View className="rounded-full bg-[#F5F7FB] dark:bg-[#1D263B] px-3 py-1">
                <Text className="font-kumbh text-xs text-[#6B7280] dark:text-slate-300">
                  {channelLabel}
                </Text>
              </View>
            )}
          </View>
        </View>

        {/* Account Details */}
        <Text className="mx-5 mt-5 mb-2 font-kumbhBold text-[11px] uppercase tracking-wider text-[#6B7280] dark:text-slate-400">
          Account Details
        </Text>
        <View className="mx-4 overflow-hidden rounded-[24px] border border-gray-100 dark:border-[#243049] bg-white dark:bg-[#151D30]">
          <DetailRow
            icon={<UserIcon size={16} color={colors.primary} />}
            label="Full name"
            value={user?.fullname || ""}
          />
          <DetailRow
            icon={<AtSign size={16} color={colors.primary} />}
            label="Username"
            value={user?.username ? `@${user.username}` : ""}
          />
          <DetailRow
            icon={<Mail size={16} color={colors.primary} />}
            label="Email"
            value={user?.email || ""}
          />
          <DetailRow
            icon={<Phone size={16} color={colors.primary} />}
            label="Phone"
            value={phone}
            withBorder={false}
          />
        </View>

        {/* Appearance */}
        <Text className="mx-5 mt-5 mb-2 font-kumbhBold text-[11px] uppercase tracking-wider text-[#6B7280] dark:text-slate-400">
          Preferences
        </Text>
        <ThemeModeSelector className="mx-4" />

        {/* Pending App Update */}
        {pending && (
          <View className="mx-4 mt-4 rounded-[24px] border border-gray-100 dark:border-[#243049] bg-white dark:bg-[#151D30] p-4">
            <View className="flex-row items-center">
              <View className="mr-3 h-10 w-10 items-center justify-center rounded-xl bg-[#EEF2FF] dark:bg-[#1E2949]">
                <ArrowUpCircle size={18} color={colors.primary} />
              </View>
              <View className="flex-1">
                <Text className="font-kumbhBold text-sm text-[#111827] dark:text-slate-50">
                  Update available
                </Text>
                <Text className="mt-0.5 font-kumbh text-xs text-[#6B7280] dark:text-slate-400">
                  {pending.latestVersion
                    ? `Version ${pending.latestVersion} is ready.`
                    : "A new update is ready."}
                </Text>
              </View>
              <Pressable
                onPress={applyPending}
                className="rounded-xl bg-primary px-4 py-2 active:opacity-90"
              >
                <Text className="font-kumbhBold text-xs text-white">
                  Update
                </Text>
              </Pressable>
            </View>
          </View>
        )}

        {/* Session & Danger Actions */}
        <View className="mx-4 mt-5 overflow-hidden rounded-[24px] border border-gray-100 dark:border-[#243049] bg-white dark:bg-[#151D30]">
          <Pressable
            onPress={onLogOut}
            className="flex-row items-center justify-center gap-2.5 py-4 active:opacity-75"
          >
            <LogOut size={18} color={isDark ? "#F87171" : "#E24C4B"} />
            <Text className="font-kumbhBold text-[15px] text-[#E24C4B] dark:text-red-400">
              Log Out
            </Text>
          </Pressable>

          {allowDeleteAccount && (
            <>
              <View className="mx-4 h-px bg-gray-100 dark:bg-[#243049]" />
              <Pressable
                onPress={openDeleteModal}
                disabled={deleting}
                className="flex-row items-center justify-center gap-2.5 py-4 active:opacity-75"
              >
                <Trash2 size={17} color={isDark ? "#FCA5A5" : "#DC2626"} />
                <Text className="font-kumbhBold text-[14px] text-red-600 dark:text-red-300">
                  Delete Account
                </Text>
              </Pressable>
            </>
          )}
        </View>

        {phase === "loading" && !user && (
          <View className="mt-8 items-center">
            <ActivityIndicator size="small" color={colors.primary} />
            <Text className="mt-2 font-kumbh text-xs text-[#6B7280] dark:text-slate-400">
              Loading profile...
            </Text>
          </View>
        )}
      </ScrollView>

      {allowDeleteAccount && (
        <Modal
          transparent
          visible={showDeleteModal}
          animationType="fade"
          onRequestClose={closeDeleteModal}
        >
          <KeyboardAvoidingView
            className="flex-1"
            behavior={Platform.OS === "ios" ? "padding" : "height"}
            keyboardVerticalOffset={
              Platform.select({ ios: 70, android: 0 }) as number
            }
          >
            <ScrollView
              className="flex-1 bg-black/50"
              contentContainerStyle={{
                flexGrow: 1,
                justifyContent: "center",
                paddingHorizontal: 24,
              }}
              keyboardShouldPersistTaps="handled"
            >
              <View className="w-full rounded-[28px] border border-gray-100 dark:border-[#243049] bg-white dark:bg-[#151D30] p-6">
                <Text className="mb-1 font-kumbhBold text-lg text-[#111827] dark:text-slate-50">
                  Delete account
                </Text>
                <Text className="mb-4 font-kumbh text-sm leading-5 text-gray-500 dark:text-slate-400">
                  This action is permanent. Please enter your password to
                  confirm.
                </Text>

                <Text className="mb-2 font-kumbhBold text-xs text-gray-700 dark:text-slate-300">
                  Password
                </Text>
                <View className="h-12 justify-center rounded-2xl border border-gray-200 dark:border-[#27344E] bg-[#F9FAFB] dark:bg-[#1D263B] px-3.5">
                  <CustomTextInput
                    value={deletePassword}
                    onChangeText={setDeletePassword}
                    secureTextEntry
                    placeholder="Enter your password"
                    className="h-full w-full text-sm"
                  />
                </View>

                {deleteError ? (
                  <Text className="mt-2 font-kumbh text-xs text-red-500 dark:text-red-400">
                    {deleteError}
                  </Text>
                ) : null}

                <View className="mt-5 flex-row justify-end gap-2.5">
                  <Pressable
                    onPress={closeDeleteModal}
                    disabled={deleting}
                    className="rounded-2xl border border-gray-200 dark:border-[#27344E] bg-[#F5F7FB] dark:bg-[#1D263B] px-4 py-2.5"
                  >
                    <Text className="font-kumbhBold text-sm text-gray-700 dark:text-slate-200">
                      Cancel
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={handleConfirmDelete}
                    disabled={deleting}
                    className="flex-row items-center justify-center rounded-2xl bg-red-600 px-4 py-2.5"
                  >
                    {deleting && (
                      <ActivityIndicator size="small" color="#ffffff" />
                    )}
                    <Text
                      className={`font-kumbhBold text-sm text-white ${
                        deleting ? "ml-2" : ""
                      }`}
                    >
                      {deleting ? "Deleting..." : "Confirm delete"}
                    </Text>
                  </Pressable>
                </View>
              </View>
            </ScrollView>
          </KeyboardAvoidingView>
        </Modal>
      )}
    </SafeAreaView>
  );
}
