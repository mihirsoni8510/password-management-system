"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { GrantPermissionModalProps, PermissionWithUser, User } from "@/types/types";
import { usePermissions } from "@/hooks/usePermissions";
import { toast } from "sonner";
import { X } from "lucide-react";
import { PermissionManager } from "../PermissionManager";

export default function GrantPermissionModal({
  credentialId,
  credential,
  users,
  onGrant,
  onCancel,
  isLoadingUsers,
}: GrantPermissionModalProps) {
  const [selectedUserId, setSelectedUserId] = useState<string>("");

  const {
    permissions = [],
    isLoading,
    createPermission,
    deletePermission,
    isCreating,
    isDeleting,
  } = usePermissions(credentialId, credential.project_id);

  // Filter out users who already have permissions
  const availableUsers = users.filter(
    (user) => !permissions.some((p) => p.user_id === user.id)
  ) as User[];

  // Resolution of display email for a permission
  const getPermissionEmail = (perm: PermissionWithUser): string => {
    if (perm.profiles?.email) return perm.profiles.email;
    const m = users.find(u => u.id === perm.user_id);
    return m?.email || perm.user_id;
  };

  const validPermissions = permissions.filter((p) => {
    return users.some(u => u.id === p.user_id);
  });

  const handleGrant = () => {
    if (!selectedUserId) {
      toast.error("Please select a user");
      return;
    }

    const selectedUser = users.find(u => u.id === selectedUserId);
    if (!selectedUser) return;

    // Fire and forget - Optimistic update handles the UI
    createPermission({
      user_id: selectedUserId,
      credential_id: credentialId,
      can_view: true,
      can_edit: false,
      can_delete: false,
      optimisticProfile: {
        email: selectedUser.email,
        full_name: selectedUser.name || selectedUser.email
      }
    }).catch((error) => {
      console.error("Grant permission failed:", error);
    });

    // Immediately update UI state
    onGrant({ success: true, message: "Permission granted successfully" });
    setSelectedUserId("");
  };

  const handleDelete = async (id: string) => {
    try {
      await deletePermission(id);
    } catch (error) {
      console.error("Failed to delete permission:", error);
    }
  };

  return (
    <div className="p-5">
      <div className="relative mb-4">
        <h3 className="text-lg font-medium pt-4">Grant Permission</h3>
        {onCancel && (
          <Button
            variant="ghost"
            size="icon"
            className="absolute top-0 left-115"
            onClick={onCancel}
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </Button>
        )}
      </div>

      <PermissionManager
        availableUsers={availableUsers}
        selectedUserId={selectedUserId}
        onUserSelect={setSelectedUserId}
        onGrant={handleGrant}
        isGranting={isCreating}
        permissions={validPermissions}
        isLoadingPermissions={isLoading}
        isLoadingUsers={isLoadingUsers}
        onRevoke={(perm) => handleDelete(perm.id)}
        isRevoking={isDeleting}
        grantButtonLabel="Grant Access"
        emptyListMessage="No permissions granted yet"
        listTitle="Current Permissions"
        getItemKey={(perm) => perm.id}
        renderListItem={(perm) => (
          <p className="font-medium">{getPermissionEmail(perm)}</p>
        )}
      />
    </div>
  );
}
