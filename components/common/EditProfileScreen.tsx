import PlatformAdaptiveHeader from "@/components/common/PlatformAdaptiveHeader";
import CustomTextInput from "@/components/ui/CustomInput";
import { useAppTheme } from "@/hooks/useAppTheme";
import { selectUpload } from "@/redux/upload/upload.slice";
import { uploadSingle } from "@/redux/upload/upload.thunks";
import { selectUser } from "@/redux/user/user.slice";
import { updateProfile } from "@/redux/user/user.thunks";
import { useAppDispatch } from "@/store/hooks";
import * as ImagePicker from "expo-image-picker";
import { StatusBar } from "expo-status-bar";
import { AtSign, Camera, User as UserIcon } from "lucide-react-native";
import React, { useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useSelector } from "react-redux";

function getInitials(name?: string | null) {
  const parts = String(name ?? "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export default function EditProfileScreen() {
  const { isDark, colors } = useAppTheme();
  const dispatch = useAppDispatch();
  const isIOS = Platform.OS === "ios";
  const current = useSelector(selectUser);
  const upload = useSelector(selectUpload);

  const [fullname, setFullname] = useState(current?.fullname || "");
  const [username, setUsername] = useState(current?.username || "");
  const [photo, setPhoto] = useState<string | undefined>(
    current?.profilePicture || undefined,
  );
  const [photoFile, setPhotoFile] = useState<{
    uri: string;
    name?: string;
    type?: string;
  } | null>(null);
  const [saving, setSaving] = useState(false);

  async function pickPhoto() {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== "granted") {
      Alert.alert(
        "Permission required",
        "Please allow photo library access to change your picture.",
      );
      return;
    }
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
      base64: false,
    });

    if (!res.canceled && res.assets?.[0]) {
      const a = res.assets[0];
      setPhoto(a.uri);
      setPhotoFile({
        uri: a.uri,
        name: a.fileName || `avatar_${Date.now()}.jpg`,
        type: a.mimeType || "image/jpeg",
      });
    }
  }

  const canSave = useMemo(() => {
    if (saving) return false;
    return fullname.trim().length >= 2 && username.trim().length >= 2;
  }, [fullname, username, saving]);

  async function onSave() {
    try {
      if (!canSave) return;
      setSaving(true);
      let profilePictureUrl: string | undefined;
      if (photoFile?.uri) {
        const up = await dispatch(
          uploadSingle({
            uri: photoFile.uri,
            name: photoFile.name,
            type: photoFile.type,
          }),
        ).unwrap();
        profilePictureUrl = up.url;
      }
      const payload: Record<string, any> = {
        fullname: fullname.trim(),
        username: username.trim().toLowerCase(),
      };
      if (profilePictureUrl) payload.profilePicture = profilePictureUrl;
      await dispatch(updateProfile(payload)).unwrap();
    } catch {
      // toasts already shown in thunks
    } finally {
      setSaving(false);
    }
  }

  return (
    <SafeAreaView
      className="flex-1 bg-[#F5F7FB] dark:bg-[#0B1120]"
      edges={isIOS ? ["left", "right"] : ["top", "left", "right", "bottom"]}
    >
      <StatusBar style={isDark ? "light" : "dark"} />
      <PlatformAdaptiveHeader
        title="Edit Profile"
        backgroundColor="#F5F7FB"
      />

      <KeyboardAvoidingView
        behavior={Platform.select({ ios: "padding", android: undefined })}
        style={{ flex: 1 }}
      >
        <ScrollView
          className="flex-1"
          contentContainerStyle={{
            paddingHorizontal: 20,
            paddingTop: 20,
            paddingBottom: 32,
          }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Avatar Picker */}
          <View className="items-center mb-7">
            <Pressable
              onPress={pickPhoto}
              className="relative active:opacity-85"
              accessibilityRole="button"
              accessibilityLabel="Change profile photo"
            >
              <View className="h-24 w-24 items-center justify-center overflow-hidden rounded-full border border-gray-200 dark:border-[#243049] bg-[#EEF2FF] dark:bg-[#1E2949]">
                {photo ? (
                  <Image
                    source={{ uri: photo }}
                    className="h-24 w-24"
                    resizeMode="cover"
                  />
                ) : (
                  <Text className="font-kumbhBold text-2xl text-[#4C5FAB] dark:text-[#93A8FF]">
                    {getInitials(fullname || current?.username)}
                  </Text>
                )}
              </View>
              <View className="absolute bottom-0 right-0 h-8 w-8 items-center justify-center rounded-full border-2 border-[#F5F7FB] dark:border-[#0B1120] bg-[#4C5FAB]">
                <Camera size={14} color="#FFFFFF" />
              </View>
            </Pressable>

            <Pressable onPress={pickPhoto} hitSlop={8} className="mt-2.5">
              <Text className="font-kumbhBold text-xs text-primary dark:text-[#93A8FF]">
                {saving && upload?.phase === "uploading"
                  ? `Uploading… ${upload.progress}%`
                  : "Change photo"}
              </Text>
            </Pressable>
          </View>

          {/* Form Fields */}
          <View className="gap-4">
            <View>
              <Text className="mb-2 font-kumbhBold text-xs uppercase tracking-wider text-[#6B7280] dark:text-slate-400">
                Full name
              </Text>
              <View className="h-14 flex-row items-center rounded-2xl border border-gray-200 dark:border-[#27344E] bg-white dark:bg-[#151D30] px-4">
                <UserIcon size={17} color={colors.iconMuted} />
                <CustomTextInput
                  value={fullname}
                  onChangeText={setFullname}
                  placeholder="Your full name"
                  className="ml-3 h-full flex-1"
                  autoCapitalize="words"
                />
              </View>
            </View>

            <View>
              <Text className="mb-2 font-kumbhBold text-xs uppercase tracking-wider text-[#6B7280] dark:text-slate-400">
                Username
              </Text>
              <View className="h-14 flex-row items-center rounded-2xl border border-gray-200 dark:border-[#27344E] bg-white dark:bg-[#151D30] px-4">
                <AtSign size={17} color={colors.iconMuted} />
                <CustomTextInput
                  value={username}
                  onChangeText={setUsername}
                  placeholder="username"
                  className="ml-3 h-full flex-1"
                  autoCapitalize="none"
                />
              </View>
            </View>
          </View>

          {/* Save Button */}
          <Pressable
            disabled={!canSave || saving}
            onPress={onSave}
            className={`mt-7 items-center justify-center rounded-2xl py-4 ${
              canSave ? "bg-primary active:opacity-90" : "bg-primary/50"
            }`}
          >
            {saving ? (
              upload?.phase === "uploading" ? (
                <Text className="font-kumbhBold text-sm text-white">
                  Uploading {upload.progress}%
                </Text>
              ) : (
                <View className="flex-row items-center gap-2">
                  <ActivityIndicator size="small" color="#fff" />
                  <Text className="font-kumbhBold text-sm text-white">
                    Saving…
                  </Text>
                </View>
              )
            ) : (
              <Text className="font-kumbhBold text-sm text-white">
                Save Changes
              </Text>
            )}
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

