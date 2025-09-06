"use client";

import { useEffect, useState } from "react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardFooter,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import CreateTenantModal from "../components/CreateTenantModal";

interface Tenant {
  id: string;
  name: string;
}

export default function Dashboard() {
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [loading, setLoading] = useState(true);
  const [newTenant, setNewTenant] = useState("");
  const [creating, setCreating] = useState(false);
  const [open, setOpen] = useState(false);

  // Load tenants on mount
  useEffect(() => {
    async function loadTenants() {
      const res = await fetch("/api/tenants");
      const data = await res.json();
      setTenants(data);
      setLoading(false);
    }
    loadTenants();
  }, []);

  // // Create new tenant
  // async function handleCreateTenant() {
  //   if (!newTenant.trim()) return;
  //   setCreating(true);
  //   try {
  //     const res = await fetch("/api/tenants", {
  //       method: "POST",
  //       headers: { "Content-Type": "application/json" },
  //       body: JSON.stringify({ name: newTenant }),
  //     });

  //     const data = await res.json();

  //     if (res.ok) {
  //       setTenants((prev) => [...prev, data.tenant]);
  //       setNewTenant("");
  //     } else {
  //       alert(data.error || "Error creating tenant");
  //     }
  //   } finally {
  //     setCreating(false);
  //   }
  // }

  if (loading) return <p className="p-6">Loading...</p>;

  return (
    <div className="p-6 space-y-6">
      <h1 className="text-2xl font-bold">My Tenants</h1>

      <Button onClick={() => setOpen(true)}>Create New Tenant</Button>

      <CreateTenantModal
        open={open}
        onClose={() => setOpen(false)}
        onCreated={(tenant) => setTenants((prev) => [...prev, tenant])}
      />

      {/* Tenant list */}
      <div className="space-y-3">
        {tenants.length === 0 && (
          <p className="text-muted-foreground">No tenants found</p>
        )}
        {tenants.map((t) => (
          <Card key={t.id} className="w-full">
            <CardHeader>
              <CardTitle>
                <a
                  href={`/dashboard/tenant/${t.id}`}
                  className="text-blue-600 underline"
                >
                  {t.name}
                </a>
              </CardTitle>
            </CardHeader>
            <CardFooter>
              <p className="text-sm text-muted-foreground">Tenant ID: {t.id}</p>
            </CardFooter>
          </Card>
        ))}
      </div>
    </div>
  );
}
