"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Credential, Permission } from "@/types/types";

type User = { id: string; name: string };
type GrantResult = Permission | { success: boolean; message?: string };

type GrantPermissionModalProps = {
  credentialId: string;
  credential: Credential;
  users: User[];
  onGrant: (result: GrantResult) => void;
};

export default function GrantPermissionModal({
  credentialId,
  credential,
  users,
  onGrant,
}: GrantPermissionModalProps) {
  const [selectedUserId, setSelectedUserId] = useState<string>("");
  const [permission, setPermission] = useState<string>("read");
  const [loading, setLoading] = useState(false);

  const handleGrant = async () => {
    if (!selectedUserId) return alert("Please select a user");

    setLoading(true);
    try {
      const res = await fetch(
        `/api/projects/${credential.project_id}/credentials/${credentialId}/permission`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ user_id: selectedUserId, permission }),
        }
      );

      const data = await res.json();
      if (res.ok) {
        onGrant(data);
      } else {
        onGrant({ success: false, message: data.error || "Failed to grant" });
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to grant";
      onGrant({ success: false, message });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mt-2 border-t pt-4">
      <h3 className="mb-2 font-semibold">Grant Permission</h3>
      <div className="flex gap-2">
        <select
          className="border rounded px-2 py-1 flex-1"
          value={selectedUserId}
          onChange={(e) => setSelectedUserId(e.target.value)}
        >
          <option value="">Select user</option>
          {users.map((u) => (
            <option key={u.id} value={u.id}>
              {u.name}
            </option>
          ))}
        </select>

        <select
          className="border rounded px-2 py-1"
          value={permission}
          onChange={(e) => setPermission(e.target.value)}
        >
          <option value="view">View</option>
          <option value="use">Use</option>
          <option value="manage">Manage</option>
        </select>

        <Button onClick={handleGrant} disabled={loading}>
          {loading ? "Granting..." : "Grant"}
        </Button>
      </div>
    </div>
  );
}
