"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { GrantPermissionModalProps, PermissionRecord, User, Permission } from "@/types/types";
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
  const [editing, setEditing] = useState<string | null>(null);
  const [editPermission, setEditPermission] = useState<string>("");

  const {
    permissions = [],
    isLoading,
    createPermission,
    updatePermission,
    deletePermission,
    isCreating,
    isUpdating,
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

  // Get permission level
  const getPermissionLevel = (perm: PermissionRecord): PermissionLevel => {
    if (perm.can_delete) return 'delete';
    if (perm.can_edit) return 'edit';
    return 'view';
  };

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

  // 🔹 Update permission
  const handleUpdatePermission = async (permissionId: string) => {
    if (!editPermission) return;
    
    try {
      await updatePermission({
        id: permissionId,
        updates: {
          can_view: editPermission === 'view',
          can_edit: editPermission === 'edit',
          can_delete: editPermission === 'delete'
        }
      });
      setEditing(null);
    } catch (error) {
      console.error("Failed to update permission:", error);
    }
  };

  // 🔹 Delete permission
  const handleDelete = async (id: string) => {
    try {
      await deletePermission(id);
    } catch (error) {
      console.error("Failed to delete permission:", error);
    }
  };

  // 🔹 Save edited permission
  const handleEditSave = async (id: string) => {
    if (!editPermission) return;
    
    try {
      await updatePermission({
        id,
        updates: {
          can_view: editPermission === 'view',
          can_edit: editPermission === 'edit',
          can_delete: editPermission === 'delete'
        }
      });
      setEditing(null);
    } catch (error) {
      console.error("Failed to update permission:", error);
    }
  };

  // 🔹 Start editing a permission
  const handleEditStart = (id: string, perm: PermissionRecord) => {
    setEditing(id);
    if (perm.can_delete) setEditPermission('delete');
    else if (perm.can_edit) setEditPermission('edit');
    else if (perm.can_view) setEditPermission('view');
    else setEditPermission('');
  };

  // 🔹 Cancel editing
  const handleCancelEdit = () => {
    setEditing(null);
    setEditPermission("");
  };

  // 🔹 Handle permission change in edit mode
  const handlePermissionChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setEditPermission(e.target.value);
  };

  // 🔹 Handle user selection change
  const handleUserChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setSelectedUserId(e.target.value);
  };

  if (isLoading) {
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
        <h4 className="font-medium">Current Permissions</h4>
        {permissions.length === 0 ? (
          <p className="text-sm text-gray-500">No permissions granted yet</p>
        ) : (
          <div className="border rounded divide-y">
            {permissions.map((perm) => (
              <div key={perm.id} className="p-3 flex justify-between items-center">
                <div>
                  <p className="font-medium">
                    {perm.profiles?.email || perm.user_id}
                  </p>
                  <p className="text-sm text-gray-500">
                    {getPermissionText(perm)} • {new Date(perm.created_at || '').toLocaleString()}
                  </p>
                </div>
                <div className="flex gap-2">
                  {editing === perm.id ? (
                    <>
                      <select
                        className="p-1 border rounded"
                        value={editPermission}
                        onChange={handlePermissionChange}
                      >
                        <option value="view">View</option>
                        <option value="edit">Edit</option>
                        <option value="delete">Delete</option>
                      </select>
                      <Button
                        size="sm"
                        onClick={() => handleEditSave(perm.id)}
                        disabled={isUpdating}
                      >
                        {isUpdating ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          'Save'
                        )}
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={handleCancelEdit}
                        disabled={isUpdating}
                      >
                        Cancel
                      </Button>
                    </>
                  ) : (
                    <>
                      <span className="px-2 py-1 text-sm bg-gray-100 rounded">
                        {getPermissionText(perm)}
                      </span>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleEditStart(perm.id, perm as PermissionRecord)}
                        disabled={isDeleting}
                      >
                        Edit
                      </Button>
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
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="mt-6 flex justify-end gap-2">
        <Button variant="outline" onClick={onCancel}>
          Close
        </Button>
      </div>
    </div>
  );
}
