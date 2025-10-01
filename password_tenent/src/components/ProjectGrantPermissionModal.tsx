"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useProjectPermissions, useRevokeProjectPermission, useUpsertProjectPermission } from "@/hooks/useProjectPermissions";
import type { User } from "@/types/types";

type Role = "view" | "manage";

export interface ProjectGrantPermissionModalProps {
  projectId: string;
  users: User[];
  onClose?: () => void;
  inline?: boolean; // render compact inline panel
  className?: string;
  open?: boolean; // only used when inline=false
  fixedRole?: Role; // if provided, role is fixed and selector hidden
}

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
    await upsert({ project_id: projectId, user_id: selectedUserId, role: selectedRole });
    setSelectedUserId("");
    setSelectedRole("view");
  }

  async function handleRevoke(userId: string) {
    await revoke({ projectId, userId });
  }

  const Panel = (
    <div className={`space-y-4 ${inline ? 'border rounded-md p-4 bg-white' : ''} ${className || ''}`}>
      <div>
        {!inline && <h3 className="text-lg font-medium mb-4">Grant Project Access</h3>}
        <div className="flex gap-2">
          <select
            className="flex-1 p-2 border rounded"
            value={selectedUserId}
            onChange={(e) => setSelectedUserId(e.target.value)}
            disabled={isSaving || availableUsers.length === 0}
          >
            <option value="">Select a user</option>
            {availableUsers.map((u) => (
              <option key={u.id} value={u.id}>
                {u.email}
              </option>
            ))}
          </select>

          {!fixedRole && (
            <select
              className="w-40 p-2 border rounded"
              value={selectedRole}
              onChange={(e) => setSelectedRole(e.target.value as Role)}
              disabled={isSaving}
            >
              <option value="view">View</option>
              <option value="manage">Manage</option>
            </select>
          )}

          <Button onClick={handleGrant} disabled={!selectedUserId || isSaving}>
            {isSaving ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Granting...
              </>
            ) : (
              "Grant"
            )}
          </Button>
        </div>
      </div>

      <div>
        <h4 className="font-medium mb-2">Current Access</h4>
        {permissions.length === 0 ? (
          <p className="text-sm text-gray-500">No users have access yet.</p>
        ) : (
          <div className="border rounded divide-y">
            {permissions.map((perm) => (
              <div key={`${perm.project_id}:${perm.user_id}`} className="p-3 flex items-center justify-between">
                <div>
                  <p className="font-medium">{getUserEmail(perm.user_id)}</p>
                  <p className="text-sm text-gray-500">
                  {new Date(perm.granted_at).toLocaleString()}
                  </p>
                </div>
                <div className="flex gap-2">
                  <span className="px-2 py-1 text-sm bg-gray-100 rounded">{perm.role}</span>
                  <Button
                    variant="destructive"
                    size="sm"
                    onClick={() => handleRevoke(perm.user_id)}
                    disabled={isRevoking}
                  >
                    {isRevoking ? <Loader2 className="h-4 w-4 animate-spin" /> : "Remove"}
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {!inline && onClose && (
        <div className="flex justify-end">
          <Button variant="secondary" onClick={onClose}>
            Close
          </Button>
        </div>
      )}
    </div>
  );

  if (inline) {
    return Panel;
  }

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[600px]">
        <DialogHeader>
          <DialogTitle>Grant Project Access</DialogTitle>
        </DialogHeader>
        {isLoading ? (
          <div className="p-6 flex items-center justify-center">
            <Loader2 className="h-6 w-6 animate-spin" />
          </div>
        ) : (
          Panel
        )}
      </DialogContent>
    </Dialog>
  );
}
