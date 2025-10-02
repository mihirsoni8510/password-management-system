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
import { supabase } from "@/lib/supabase";
import { inviteUserAction } from "@/actions/inviteUser";

import { InviteUserModalProps } from "@/types/types";

export default function InviteUserModal({
  open,
  onClose,
  tenantId,
  onSuccess,
}: InviteUserModalProps & { onSuccess?: () => void }) {
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<"user" | "admin">("user");
  const [permission, setPermission] = useState<"view" | "manage">("view");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setPermission(role === "admin" ? "manage" : "view");
  }, [role]);

  const handleSubmit = async () => {
    if (!email) return alert("Email is required");

    try {
      setLoading(true);

      // ✅ get current logged-in user
      const {
        data: { user },
        error,
      } = await supabase.auth.getUser();

      if (error || !user) {
        throw new Error("You must be logged in to invite users.");
      }

      // ✅ call server action directly
      const res = await inviteUserAction({
        email,
        role,
        tenantId,
        invitedById: user.id,
      });

      alert(res.message);

      // notify parent to refresh data immediately
      onSuccess?.();

      // reset form
      setEmail("");
      setRole("user");
      setPermission("view");
      onClose();
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "An unexpected error occurred.");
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

          <select
            value={role}
            onChange={(e) => setRole(e.target.value as "user" | "admin")}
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
