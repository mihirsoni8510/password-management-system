"use client";

import { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { InvitePayload, InviteUserModalProps } from "@/types/types";
import { supabase } from "@/lib/supabase";

export default function InviteUserModal({
  open,
  onClose,
  tenantId,
}: InviteUserModalProps) {
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("user");
  const [permission, setPermission] = useState("view");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (role === "user") {
      setPermission("view");
    } else if (role === "admin") {
      setPermission("manage");
    }
  }, [role]);

  async function inviteUser(email: string, role: string, tenantId?: string) {
    // ✅ Get current logged-in user directly from Supabase
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();

    if (error || !user) {
      throw new Error("You must be logged in to invite users.");
    }

    const payload: InvitePayload = {
      email,
      role,
      permission,
      invitedById: user.id, // ✅ send user_id instead of role
    };

    if (tenantId && role === "user") {
      payload.tenantId = tenantId;
    }

    const res = await fetch(`/api/invite`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    const data = await res.json();
    if (!res.ok) throw new Error(data.error);
    return data;
  }

  const handleSubmit = async () => {
    if (!email) return alert("Email is required");

    try {
      setLoading(true);
      const res = await inviteUser(email, role, tenantId);
      alert(res.message);
      setEmail("");
      setRole("user");
      setPermission("view");
      onClose();
    } catch (err: unknown) {
      if (err instanceof Error) {
        alert(err.message);
      } else {
        alert("An unexpected error occurred.");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Invite User</DialogTitle>
        </DialogHeader>

        <div className="flex flex-col gap-3">
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Enter email"
            className="border p-2 rounded w-full"
          />

          {/* Role select */}
          <select
            value={role}
            onChange={(e) => setRole(e.target.value)}
            className="border p-2 rounded w-full"
          >
            <option value="admin">Admin</option>
            <option value="user">User</option>
          </select>
        </div>

        <DialogFooter className="flex justify-end gap-2 mt-4">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={loading}>
            {loading ? "Inviting..." : "Invite"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
