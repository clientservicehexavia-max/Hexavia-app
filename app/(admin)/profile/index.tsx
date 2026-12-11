import ProfileScreen from "@/components/common/ProfileScreen";
import React from "react";

export default function AdminProfileScreen() {
  return (
    <ProfileScreen
      editRoute="/(admin)/profile/edit"
      showPendingUpdate
      resetChatOnLogout
    />
  );
}
