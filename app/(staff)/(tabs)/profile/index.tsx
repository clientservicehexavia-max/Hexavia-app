import ProfileScreen from "@/components/common/ProfileScreen";
import React from "react";

export default function StaffProfileScreen() {
  return (
    <ProfileScreen
      editRoute="/(staff)/profile/edit"
      showPendingUpdate
      resetChatOnLogout
    />
  );
}
