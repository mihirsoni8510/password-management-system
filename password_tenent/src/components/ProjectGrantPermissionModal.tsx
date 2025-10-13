"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useProjectPermissions, useRevokeProjectPermission, useUpsertProjectPermission } from "@/hooks/useProjectPermissions";
import type { ProjectGrantPermissionModalProps, Role, User } from "@/types/types";





export default function ProjectGrantPermissionModal({ projectId, users, onClose, inline = false, className, open = true, fixedRole }: ProjectGrantPermissionModalProps) {
  const [selectedUserId, setSelectedUserId] = useState<string>("");
  const [selectedRole, setSelectedRole] = useState<Role>(fixedRole ?? "view");
  const [showAllUsers, setShowAllUsers] = useState(false);

  const { data: permissions = [], isLoading } = useProjectPermissions(projectId);
  const { mutateAsync: upsert, isPending: isSaving } = useUpsertProjectPermission();
  const { mutateAsync: revoke, isPending: isRevoking } = useRevokeProjectPermission();

  const availableUsers = users.filter((u) => !permissions.some((p) => p.user_id === u.id));

  const getUserEmail = (userId: string) => users.find((u) => u.id === userId)?.email || userId;

  const formatDate = (value?: string) => {
    if (!value) return "";
    const d = new Date(value);
    const dd = String(d.getDate()).padStart(2, "0");
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const yyyy = d.getFullYear();
    const hh = String(d.getHours()).padStart(2, "0");
    const min = String(d.getMinutes()).padStart(2, "0");
    return `${dd}/${mm}/${yyyy} ${hh}:${min}`;
  };

  async function handleGrant() {
    if (!selectedUserId) return;
    try {
      await upsert({ project_id: projectId, user_id: selectedUserId, role: selectedRole });
      setSelectedUserId("");
      setSelectedRole("view");
    } catch (error) {
      console.error("Error granting permission:", error);
      // The optimistic update will be rolled back automatically
    }
  }

  async function handleRevoke(userId: string) {
    try {
      await revoke({ projectId, userId });
    } catch (error) {
      console.error("Error revoking permission:", error);
      // The optimistic update will be rolled back automatically
    }
  }

  const Panel = (
    <div className={`space-y-4 ${inline ? "border rounded-md p-4 bg-white" : ""} ${className || ""}`}>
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

          <Button onClick={handleGrant} disabled={!selectedUserId || isSaving}>
            Grant
          </Button>
        </div>
      </div>

      <div>
        <div className="flex items-center justify-between mb-2">
          <h4 className="font-medium">Current Access</h4>
          {permissions.length > 2 && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setShowAllUsers(!showAllUsers)}
            >
              {showAllUsers ? "Show Less" : `Show All (${permissions.length})`}
            </Button>
          )}
        </div>
        
        {permissions.length === 0 ? (
          <p className="text-sm text-gray-500">No users have access yet.</p>
        ) : (
          <div className="border rounded divide-y">
            {(showAllUsers || permissions.length <= 2 ? permissions : permissions.slice(0, 2)).map((perm) => (
              <div key={`${perm.project_id}:${perm.user_id}`} className="p-3 flex items-center justify-between">
                <div>
                  <p className="font-medium">{getUserEmail(perm.user_id)}</p>
                  <p className="text-sm text-gray-500">
                  {formatDate(perm.granted_at)}
                  </p>
                </div>
                <div className="flex gap-2">
              
                  <Button
                    variant="destructive"
                    size="sm"
                    onClick={() => handleRevoke(perm.user_id)}
                    disabled={isRevoking}
                  >
                    Remove
                  </Button>
                </div>
              </div>
            ))}
            
            {!showAllUsers && permissions.length > 2 && (
              <div className="p-3 text-center">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowAllUsers(true)}
                  className="text-blue-600"
                >
                  + {permissions.length - 2} more users
                </Button>
              </div>
            )}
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
