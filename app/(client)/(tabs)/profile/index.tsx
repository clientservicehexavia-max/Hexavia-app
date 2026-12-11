import ProfileScreen from "@/components/common/ProfileScreen";
import React from "react";

export default function ClientProfileScreen() {
  return (
    <ProfileScreen
      editRoute="/(client)/profile/edit"
      allowDeleteAccount
    />
  );
}
