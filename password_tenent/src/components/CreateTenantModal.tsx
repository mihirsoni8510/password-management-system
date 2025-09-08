"use client";

import { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Tenant } from "@/app/AdminDashboard/page";

interface CreateTenantModalProps {
  open: boolean;
  onClose: () => void;
  onCreated: (tenant: Tenant) => void;
  tenant?: Tenant | null;
}

export default function CreateTenantModal({
  open,
  onClose,
  onCreated,
  tenant,
}: CreateTenantModalProps) {
  const [tenantName, setTenantName] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setTenantName(tenant?.name || "");
  }, [tenant]);

  async function handleSave() {
    if (!tenantName.trim()) return;
    setLoading(true);

    try {
      const method = tenant?.id ? "PATCH" : "POST";
      const url = tenant?.id ? `/api/tenants/${tenant.id}` : "/api/tenants";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: tenantName }),
      });

      const data = await res.json();

      if (!res.ok) throw new Error(data.error || "Failed to save tenant");

      onCreated(data);
      setTenantName("");
      onClose();
    } catch (err: unknown) {
      if (err instanceof Error) {
        console.error(err);
        alert(err.message);
      } else {
        console.error("Unexpected error:", err);
        alert("Failed to save tenant");
      }
    } finally {
      setLoading(false);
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

        <Input
          type="text"
          placeholder="Tenant name"
          value={tenantName}
          onChange={(e) => setTenantName(e.target.value)}
        />

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={loading}>
            {loading
              ? tenant
                ? "Saving..."
                : "Creating..."
              : tenant
              ? "Save"
              : "Create"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
