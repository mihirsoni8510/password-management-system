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
import { inviteUser } from "@/actions/users";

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
    setAdminEmail(""); // reset admin email when modal opens or tenant changes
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
        // Update existing tenant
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
        // Create new tenant
        const newTenant = await createTenant.mutateAsync({
          name: tenantName,
          owner_id: "", // This should be set by the server based on the session
        });

        // If admin email is provided, invite them
        if (adminEmail) {
          try {
            await inviteUser({
              email: adminEmail,
              tenant_id: newTenant.id,
              role: "admin",
              invited_by: "", // This should be set by the server based on the session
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
        description: error instanceof Error ? error.message : "Failed to save tenant",
        variant: "destructive",
      });
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {tenant ? "Edit Tenant" : "Create New Tenant"}
          </DialogTitle>
        </DialogHeader>

        <div className="flex flex-col gap-3">
          <Input
            type="text"
            placeholder="Tenant name"
            value={tenantName}
            onChange={(e) => setTenantName(e.target.value)}
          />

          {!tenant && (
            <Input
              type="email"
              placeholder="Assign Admin by email "
              value={adminEmail}
              onChange={(e) => setAdminEmail(e.target.value)}
            />
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={isSaving}>
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={isSaving}>
            {isSaving ? "Saving..." : "Save"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
