"use client";

import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useProjectPermissions, useRevokeProjectPermission, useUpsertProjectPermission } from "@/hooks/useProjectPermissions";
import type { ProjectPermissionModalProps, Role } from "@/types/types";
import { formatDateTime } from "@/lib/utils/date";
import { PermissionManager } from "@/components/PermissionManager";
import { RoleSelect } from "@/components/Settings/RoleSelect";

const PROJECT_ROLES = [
  { value: "view", label: "View" },
  { value: "manage", label: "Manage" },
];

export default function ProjectPermissionModal({ projectId, users, onClose, inline = false, className, open = true, fixedRole }: ProjectPermissionModalProps) {
  const [selectedUserId, setSelectedUserId] = useState<string>("");
  const [selectedRole, setSelectedRole] = useState<Role>(fixedRole ?? "view");

  const { data: permissions = [], isLoading } = useProjectPermissions(projectId);
  const { mutateAsync: upsert, isPending: isSaving } = useUpsertProjectPermission();
  const { mutateAsync: revoke, isPending: isRevoking } = useRevokeProjectPermission();

  const validPermissions = permissions.filter((p) => users.some((u) => u.id === p.user_id));
  const availableUsers = users
    .filter((u) => !permissions.some((p) => p.user_id === u.id));
  const getUserEmail = (userId: string) => users.find((u) => u.id === userId)?.email || userId;

  async function handleGrant() {
    if (!selectedUserId) return;
    try {
      await upsert({ project_id: projectId, user_id: selectedUserId, role: selectedRole });
      setSelectedUserId("");
      setSelectedRole("view");
    } catch (error) {
      console.error("Error granting permission:", error);
    }
  }

  async function handleRevoke(userId: string) {
    try {
      await revoke({ projectId, userId });
    } catch (error) {
      console.error("Error revoking permission:", error);
    }
  }

  const PermissionContent = (
    <PermissionManager
      availableUsers={availableUsers}
      selectedUserId={selectedUserId}
      onUserSelect={setSelectedUserId}
      onGrant={handleGrant}
      isGranting={isSaving}
      permissions={validPermissions}
      isLoadingPermissions={isLoading}
      onRevoke={(perm) => handleRevoke(perm.user_id)}
      isRevoking={isRevoking}
      grantButtonLabel="Grant"
      emptyListMessage="No users have access yet."
      listTitle="Current Project Permissions"
      className={className}
      getItemKey={(perm) => `${perm.project_id}:${perm.user_id}`}
      renderListItem={(perm) => (
        <div>
          <p className="font-medium text-sm">{getUserEmail(perm.user_id)}</p>
          <div className="flex text-xs text-muted-foreground gap-2 mt-0.5">
            <span className="flex items-center">
              {formatDateTime(perm.granted_at)}
            </span>
          </div>
        </div>
      )}
      renderGrantControls={!fixedRole ? () => (
        <div className="w-full sm:w-32">
          <RoleSelect
            options={PROJECT_ROLES}
            value={selectedRole}
            onChange={(val) => setSelectedRole(val as Role)}
            disabled={isSaving}
            className="w-full h-10"
          />
        </div>
      ) : undefined}
    />
  );

  if (inline) {
    return (
      <div className={`p-4 border rounded-md bg-white ${className}`}>
        {PermissionContent}
      </div>
    );
  }

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[600px] max-w-[95vw] w-full p-4 sm:p-6">
        <DialogHeader>
          <DialogTitle>Grant Project</DialogTitle>
        </DialogHeader>
        <div className="mt-2">
          {PermissionContent}
        </div>
      </DialogContent>
    </Dialog>
  );
}
