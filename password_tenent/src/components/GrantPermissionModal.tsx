"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { UserSelect } from "@/components/UserSelect";
import { GrantPermissionModalProps, User } from "@/types/types";
import { usePermissions, PermissionWithUser } from "@/hooks/usePermissions";
import { toast } from "sonner";
import { X } from "lucide-react";
import { Loading } from "@/components/ui/loading";

export default function GrantPermissionModal({
  credentialId,
  credential,
  users,
  onGrant,
  onCancel,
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


  const handleGrant = async () => {
    if (!selectedUserId) {
      toast.error("Please select a user");
      return;
    }

    const selectedUser = users.find(u => u.id === selectedUserId);
    if (!selectedUser) return;

    try {
      await createPermission({
        user_id: selectedUserId,
        credential_id: credentialId,
        can_view: true,
        can_edit: false,
        can_delete: false,
        optimisticProfile: {
          email: selectedUser.email,
          full_name: selectedUser.name || selectedUser.email
        }
      });
      
      onGrant({ success: true, message: "Permission granted successfully" });
      setSelectedUserId("");
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to grant permission";
      onGrant({ success: false, message });
    }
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
      
      <div className="flex gap-2 mb-6">
        <UserSelect
          users={availableUsers}
          value={selectedUserId}
          onChange={setSelectedUserId}
          disabled={isCreating}
          emptyMessage="No user email found"
        />
        <Button 
          onClick={handleGrant} 
          disabled={!selectedUserId || isCreating}
        >
          Grant Access
        </Button>
      </div>

      <div className="space-y-4">
        <h4 className="font-medium">Current Permissions ({permissions.length})</h4>
        {isLoading ? (
          <div className="flex justify-center py-4">
            <Loading />
          </div>
        ) : permissions.length === 0 ? (
          <p className="text-sm text-gray-500">No permissions granted yet</p>
        ) : (
          <div className="border rounded divide-y">
            {permissions.map((perm) => (
                <div key={perm.id} className="p-3 flex justify-between items-center">
                <div>
                  <p className="font-medium">{getPermissionEmail(perm)}</p>              
                </div>
                <div className="flex gap-2">
                 
                  <Button
                    variant="destructive"
                    size="sm"
                    onClick={() => handleDelete(perm.id)}
                    disabled={isDeleting}
                  >
                    Remove
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
