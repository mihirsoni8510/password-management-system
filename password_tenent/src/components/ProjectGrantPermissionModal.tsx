"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { UserSelect } from "@/components/UserSelect";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useProjectPermissions, useRevokeProjectPermission, useUpsertProjectPermission } from "@/hooks/useProjectPermissions";
import type { ProjectGrantPermissionModalProps, Role, User } from "@/types/types";
import { formatDateTime } from "@/lib/utils/date";
import { PermissionManager } from "@/components/PermissionManager";
import { Loading } from "@/components/ui/loading";
import { RoleSelect } from "@/components/RoleSelect";

const PROJECT_ROLES = [
  { value: "view", label: "View" },
  { value: "manage", label: "Manage" },
];

export default function ProjectGrantPermissionModal({ projectId, users, onClose, inline = false, className, open = true, fixedRole }: ProjectGrantPermissionModalProps) {
  const [selectedUserId, setSelectedUserId] = useState<string>("");
  const [selectedRole, setSelectedRole] = useState<Role>(fixedRole ?? "view");
  
  const { data: permissions = [], isLoading } = useProjectPermissions(projectId);
  const { mutateAsync: upsert, isPending: isSaving } = useUpsertProjectPermission();
  const { mutateAsync: revoke, isPending: isRevoking } = useRevokeProjectPermission();

  const availableUsers = users.filter((u) => !permissions.some((p) => p.user_id === u.id));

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
      permissions={permissions}
      isLoadingPermissions={isLoading}
      onRevoke={(perm) => handleRevoke(perm.user_id)}
      isRevoking={isRevoking}
      grantButtonLabel="Grant"
      emptyListMessage="No users have access yet."
      listTitle="Current Project Access"
      className={className}
      getItemKey={(perm) => `${perm.project_id}:${perm.user_id}`}
      renderListItem={(perm) => (
        <div>
          <p className="font-medium text-sm">{getUserEmail(perm.user_id)}</p>
          <div className="flex text-xs text-muted-foreground gap-2 mt-0.5">
             <span className="capitalize px-1.5 py-0.5 bg-slate-100 rounded text-slate-600 border border-slate-200">
              {perm.role}
            </span>
            <span className="flex items-center">
               Granted {formatDateTime(perm.granted_at)}
            </span>
          </div>
        </div>
      )}
      renderGrantControls={!fixedRole ? () => (
         <div className="w-32">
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
      <DialogContent className="sm:max-w-[600px]">
        <DialogHeader>
          <DialogTitle>Grant Project Access</DialogTitle>
        </DialogHeader>
        {PermissionContent}
      </DialogContent>
    </Dialog>
  );
}
