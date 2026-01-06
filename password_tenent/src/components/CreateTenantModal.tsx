"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useToast } from "@/components/ui/use-toast";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { CreateTenantModalProps } from "@/types/types";
import { useCreateTenant, useUpdateTenant } from "@/hooks/useTenants";
import { inviteUserByEmail } from "@/actions/users";

export default function CreateTenantModal({
  open,
  onClose,
  onCreated,
  tenant,
}: CreateTenantModalProps) {
  const [tenantName, setTenantName] = useState("");
  const [adminEmail, setAdminEmail] = useState("");
  const { toast } = useToast();
  const router = useRouter();
  const createTenant = useCreateTenant();
  const updateTenantMutation = useUpdateTenant();
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    setTenantName(tenant?.name || "");
    setAdminEmail("");
  }, [tenant, open]);

  async function handleSave() {
    if (isSaving) return;

    if (!tenantName.trim()) {
      toast({
        title: "Error",
        description: "Tenant name is required",
        variant: "destructive",
      });
      return;
    }

    setIsSaving(true);

    try {
      if (tenant?.id) {
        const updatedTenant = await updateTenantMutation.mutateAsync({
          id: tenant.id,
          name: tenantName,
        });

        toast({
          title: "Success",
          description: "Tenant updated successfully",
        });
        onCreated(updatedTenant);
      } else {
        const newTenant = await createTenant.mutateAsync({
          name: tenantName,
        });
        // If admin email is provided, invite them
        if (adminEmail) {
          try {
            await inviteUserByEmail({
              email: adminEmail,
              tenantId: newTenant.id,
              role: "admin",
            });
          } catch (error) {
            console.error("Failed to invite admin:", error);
            toast({
              title: "Warning",
              description: "Tenant created but failed to invite admin",
              variant: "destructive",
            });
          }
        }
        toast({
          title: "Success",
          description: "Tenant created successfully",
        });
        onCreated(newTenant);
      }

      setTenantName("");
      setAdminEmail("");
      onClose();
      router.refresh();
    } catch (error) {
      console.error("Error saving tenant:", error);
      toast({
        title: "Error",
        description:
          error instanceof Error ? error.message : "Failed to save tenant",
        variant: "destructive",
      });
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[450px] max-w-[95vw] w-full px-4 sm:px-7 py-6">
        <DialogHeader>
          <DialogTitle>
            {tenant ? "Edit Tenant" : "Create New Tenant"}
          </DialogTitle>
        </DialogHeader>

        <div className="flex flex-col gap-4 py-2 ">
          <Input
            type="text"
            placeholder="Tenant name"
            value={tenantName}
            onChange={(e) => setTenantName(e.target.value)}
            className="w-full"
          />

          {!tenant && (
            <Input
              type="email"
              placeholder="Assign Admin by email"
              value={adminEmail}
              onChange={(e) => setAdminEmail(e.target.value)}
              className="w-full"
            />
          )}
        </div>

        <DialogFooter className="flex flex-col sm:flex-row gap-2 sm:gap-3 mt-4">
          <Button
            variant="outline"
            onClick={onClose}
            disabled={isSaving}
            className="w-full sm:w-20"
          >
            Cancel
          </Button>
          <Button
            onClick={handleSave}
            disabled={isSaving}
            className="w-full sm:w-20 !text-white"
          >
            {isSaving ? "Saving..." : "Save"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
