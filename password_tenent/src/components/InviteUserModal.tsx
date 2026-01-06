"use client";

import { useState } from "react";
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
      onSuccess?.();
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
      <DialogContent className="sm:max-w-[450px] max-w-[95vw] w-full p-4 sm:p-6">
        <DialogHeader>
          <DialogTitle className="text-xl">Invite User to Tenant</DialogTitle>
        </DialogHeader>

        <div className="flex flex-col gap-4 py-2">
          <div className="flex flex-col gap-2">
            <label htmlFor="invite-email" className="text-sm font-medium">Email Address</label>
            <input
              id="invite-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Enter email to invite"
              className="border p-2 rounded w-full focus:outline-none focus:ring-2 focus:ring-blue-500"
              disabled={loading}
            />
          </div>
        </div>

        <DialogFooter className="flex flex-col sm:flex-row justify-end gap-2 mt-2">
          <Button
            variant="outline"
            onClick={onClose}
            className="w-full sm:w-auto"
            disabled={loading}
          >
            Cancel
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={loading}
            className="w-full sm:w-auto !text-white"
          >
            {loading ? "Sending..." : "Send Invite"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
