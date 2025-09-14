"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { GrantPermissionModalProps } from "@/types/types";
import { supabase } from "@/lib/supabase";

type PermissionRecord = {
  id: string;
  user_id: string;
  permission: string;
  granted_at: string;
};

export default function GrantPermissionModal({
  credentialId,
  credential,
  users,
  onGrant,
  onCancel,
}: GrantPermissionModalProps) {
  const [selectedUserId, setSelectedUserId] = useState<string>("");
  const [loading, setLoading] = useState(false);
  const [permissions, setPermissions] = useState<PermissionRecord[]>([]);
  const [editing, setEditing] = useState<string | null>(null);
  const [editPermission, setEditPermission] = useState<string>("");

  // 🔹 Load existing permissions on mount
  useEffect(() => {
    const fetchPermissions = async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      const res = await fetch(
        `/api/projects/${credential.project_id}/credentials/${credentialId}/permission`,
        { headers: { "x-user-id": user.id } }
      );
      if (res.ok) {
        const data = await res.json();
        setPermissions(data);
      }
    };
    fetchPermissions();
  }, [credentialId, credential.project_id]);

  // 🔹 Grant new permission
  const handleGrant = async () => {
    if (!selectedUserId) return alert("Please select a user");
    setLoading(true);

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        alert("Not authenticated");
        setLoading(false);
        return;
      }

      const res = await fetch(
        `/api/projects/${credential.project_id}/credentials/${credentialId}/permission`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-user-id": user.id,
          },
          body: JSON.stringify({ user_id: selectedUserId, permission: "view" }),
        }
      );

      const data = await res.json();
      if (res.ok) {
        setPermissions((prev) => [data, ...prev]); // add to table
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

  // 🔹 Delete permission
  const handleDelete = async (id: string) => {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;

    const res = await fetch(
      `/api/projects/${credential.project_id}/credentials/${credentialId}/permission/${id}`,
      {
        method: "DELETE",
        headers: { "x-user-id": user.id },
      }
    );

    if (res.ok) {
      setPermissions((prev) => prev.filter((p) => p.id !== id));
    }
  };

  // 🔹 Save edited permission
  const handleEditSave = async (id: string) => {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;

    const res = await fetch(
      `/api/projects/${credential.project_id}/credentials/${credentialId}/permission/${id}`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json", "x-user-id": user.id },
        body: JSON.stringify({ permission: editPermission }),
      }
    );

    if (res.ok) {
      setPermissions((prev) =>
        prev.map((p) =>
          p.id === id ? { ...p, permission: editPermission } : p
        )
      );
      setEditing(null);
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

        <Button
          variant="outline"
          onClick={onCancel ? onCancel : () => setSelectedUserId("")}
          disabled={loading}
        >
          Cancel
        </Button>

        <Button onClick={handleGrant} disabled={loading}>
          {loading ? "Granting..." : "Grant"}
        </Button>
      </div>

      {/* 🔹 Permissions table */}
      <div className="mt-4">
        <h4 className="font-medium mb-2">Existing Permissions</h4>
        <table className="w-full border text-sm">
          <thead>
            <tr className="bg-gray-100">
              <th className="border px-2 py-1 text-left">User</th>
              <th className="border px-2 py-1">Permission</th>
              <th className="border px-2 py-1">Granted At</th>
              <th className="border px-2 py-1">Actions</th>
            </tr>
          </thead>
          <tbody>
            {permissions.map((p) => {
              const user = users.find((u) => u.id === p.user_id);
              return (
                <tr key={p.id}>
                  <td className="border px-2 py-1">{user?.name || p.user_id}</td>
                  <td className="border px-2 py-1">
                    {editing === p.id ? (
                      <select
                        value={editPermission}
                        onChange={(e) => setEditPermission(e.target.value)}
                        className="border rounded px-1 py-0.5"
                      >
                        <option value="view">View</option>
                        <option value="admin">Admin</option>
                      </select>
                    ) : (
                      p.permission
                    )}
                  </td>
                  <td className="border px-2 py-1">
                    {new Date(p.granted_at).toLocaleString()}
                  </td>
                  <td className="border px-2 py-1 space-x-2">
                    {editing === p.id ? (
                      <>
                        <Button
                          size="sm"
                          onClick={() => handleEditSave(p.id)}
                        >
                          Save
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setEditing(null)}
                        >
                          Cancel
                        </Button>
                      </>
                    ) : (
                      <>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setEditing(p.id);
                            setEditPermission(p.permission);
                          }}
                        >
                          Edit
                        </Button>
                        <Button
                          size="sm"
                          variant="destructive"
                          onClick={() => handleDelete(p.id)}
                        >
                          Delete
                        </Button>
                      </>
                    )}
                  </td>
                </tr>
              );
            })}
            {permissions.length === 0 && (
              <tr>
                <td
                  colSpan={4}
                  className="text-center text-gray-500 py-2 border"
                >
                  No permissions yet
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
