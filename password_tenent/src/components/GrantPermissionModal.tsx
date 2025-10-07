"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { GrantPermissionModalProps, User } from "@/types/types";
import { usePermissions, PermissionWithUser } from "@/hooks/usePermissions";
import { Loader2 } from "lucide-react";

type PermissionLevel = 'view' | 'edit' | 'delete';

export default function GrantPermissionModal({
  credentialId,
  credential,
  users,
  onGrant,
  onCancel,
}: GrantPermissionModalProps) {
  const [selectedUserId, setSelectedUserId] = useState<string>("");
  // Editing removed: no edit state

  const {
    permissions = [],
    isLoading,
    createPermission,
    // updatePermission, // editing removed
    deletePermission,
    isCreating,
    // isUpdating, // editing removed
    isDeleting,
  } = usePermissions(credentialId, credential.project_id);


  // Filter out users who already have permissions
  const availableUsers = users.filter(
    (user) => !permissions.some((p) => p.user_id === user.id)
  ) as User[];

  // Get permission text
  const getPermissionText = (perm: PermissionWithUser): string => {
    if (perm.can_delete) return "Can delete";
    if (perm.can_edit) return "Can edit";
    if (perm.can_view) return "Can view";
    return "No access";
  };

  // Resolve display email for a permission (prefer profiles.email, else from users list, else user_id)
  const getPermissionEmail = (perm: PermissionWithUser): string => {
    if (perm.profiles?.email) return perm.profiles.email;
    const m = users.find(u => u.id === perm.user_id);
    return m?.email || perm.user_id;
  };

  const formatDate = (value?: string | null) => {
    if (!value) return "";
    const d = new Date(value);
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const yyyy = d.getFullYear();
    const hh = String(d.getHours()).padStart(2, '0');
    const min = String(d.getMinutes()).padStart(2, '0');
    return `${dd}/${mm}/${yyyy} ${hh}:${min}`;
  };

  // Editing removed: no level selection UI

  // 🔹 Grant new permission
  const handleGrant = async () => {
    if (!selectedUserId) {
      alert("Please select a user");
      return;
    }

    try {
      const result = await createPermission({
        user_id: selectedUserId,
        credential_id: credentialId,
        can_view: true,
        can_edit: false,
        can_delete: false
      });
      
      // Update the local state with the new permission
      const newPermission: PermissionWithUser = {
        ...result,
        profiles: users.find(u => u.id === selectedUserId) ? {
          id: selectedUserId,
          email: users.find(u => u.id === selectedUserId)?.email || '',
          full_name: users.find(u => u.id === selectedUserId)?.name || ''
        } : undefined
      };
      
      onGrant({ success: true, message: 'Permission granted successfully' });
      setSelectedUserId("");
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to grant permission";
      onGrant({ success: false, message });
    }
  };

  // Editing removed

  // 🔹 Delete permission
  const handleDelete = async (id: string) => {
    try {
      await deletePermission(id);
    } catch (error) {
      console.error("Failed to delete permission:", error);
    }
  };

  // Editing removed

  // Editing removed

  // 🔹 Handle user selection change
  const handleUserChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setSelectedUserId(e.target.value);
  };

  // If permissions are loading or we cannot yet resolve user emails (profiles absent and users list empty), show loader
  const needsEmailResolution = permissions.some((p) => !p.profiles?.email);
  const showInitialLoader = isLoading || (needsEmailResolution && users.length === 0);

  if (showInitialLoader) {
    return (
      <div className="p-4 flex items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin" />
      </div>
    );
  }

  return (
    <div className="p-4">
      <h3 className="text-lg font-medium mb-4">Grant Permission</h3>
      
      <div className="flex gap-2 mb-6">
        <select
          className="flex-1 p-2 border rounded"
          value={selectedUserId}
          onChange={handleUserChange}
          disabled={isCreating || availableUsers.length === 0}
        >
          <option value="">Select a user</option>
          {availableUsers.map((user) => (
            <option key={user.id} value={user.id}>
              {user.email}
            </option>
          ))}
        </select>
        <Button 
          onClick={handleGrant} 
          disabled={!selectedUserId || isCreating}
        >
          {isCreating ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Granting...
            </>
          ) : (
            "Grant Access"
          )}
        </Button>
      </div>

      <div className="space-y-4">
        <h4 className="font-medium">Current Permissions ({permissions.length})</h4>
        {permissions.length === 0 ? (
          <p className="text-sm text-gray-500">No permissions granted yet</p>
        ) : (
          <div className="border rounded divide-y">
            {permissions.map((perm) => (
                <div key={perm.id} className="p-3 flex justify-between items-center">
                <div>
                  <p className="font-medium">{getPermissionEmail(perm)}</p>
                  <p className="text-sm text-gray-500">
                    {formatDate(perm.created_at)}
                  </p>
                </div>
                <div className="flex gap-2">
                 
                  <Button
                    variant="destructive"
                    size="sm"
                    onClick={() => handleDelete(perm.id)}
                    disabled={isDeleting}
                  >
                    {isDeleting ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      'Remove'
                    )}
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
