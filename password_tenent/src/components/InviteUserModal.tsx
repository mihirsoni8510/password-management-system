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
import { toast } from "sonner";

import { InviteUserModalProps } from "@/types/types";

export default function InviteUserModal({
  open,
  onClose,
  tenantId,
  onSuccess,
}: InviteUserModalProps & { onSuccess?: () => void }) {
  const [loading, setLoading] = useState(false);
  const [email, setEmail] = useState("");

  const handleSubmit = async () => {
    try {
      setLoading(true);

      // Invite new user by email
      if (!email) {
        toast.error("Email is required");
        return;
      }

      const {
        data: { user },
        error,
      } = await supabase.auth.getUser();

      if (error || !user) {
        throw new Error("You must be logged in to invite users.");
      }

      const res = await inviteUserAction({
        email,
        role: "user",
        tenantId: tenantId || "",
        invitedById: user.id,
      });

      toast.success(res.message);

      // notify parent to refresh data immediately
      onSuccess?.();

      // reset form
      setEmail("");
      onClose();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "An unexpected error occurred.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Invite User to Tenant</DialogTitle>
        </DialogHeader>

        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-3">
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Enter email to invite"
              className="border p-2 rounded w-full"
            />
          </div>
        </div>

        <DialogFooter className="flex justify-end gap-2 mt-4">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button 
            onClick={handleSubmit} 
            disabled={loading}
          >
            {loading ? "Sending..." : "Send Invite"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
