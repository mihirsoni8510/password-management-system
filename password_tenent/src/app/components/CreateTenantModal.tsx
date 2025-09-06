"use client";

import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

interface CreateTenantModalProps {
  open: boolean;
  onClose: () => void;
  onCreated: (tenant: { id: string; name: string }) => void;
}

export default function CreateTenantModal({
  open,
  onClose,
  onCreated,
}: CreateTenantModalProps) {
  const [tenantName, setTenantName] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleCreate() {
    if (!tenantName.trim()) return;
    setLoading(true);

    try {
      //   const res = await fetch("/api/tenants", {
      //     method: "POST",
      //     headers: { "Content-Type": "application/json" },
      //     body: JSON.stringify({ name: tenantName }),
      //   });
      const res = await fetch("/api/tenants", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: tenantName }),
      });

      const data = await res.json();

      if (res.ok) {
        onCreated(data.tenant);
        setTenantName("");
        onClose();
      } else {
        alert(data.error || "Failed to create tenant");
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Create New Tenant</DialogTitle>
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
          <Button onClick={handleCreate} disabled={loading}>
            {loading ? "Creating..." : "Create"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
