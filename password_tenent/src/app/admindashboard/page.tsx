

"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Card, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import CreateTenantModal from "../../components/CreateTenantModal";
import { Edit2, Trash2 } from "lucide-react";
import { supabase } from "@/app/lib/supabase";

interface Project {
  id: string;
  tenant_id: string;
  name: string;
  description?: string;
  created_at: string;
}

export interface Tenant {
  id: string;
  name: string;
  role?: string;
  projects?: Project[];
}

export default function AdminDashboard() {
  const router = useRouter();
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [editingTenant, setEditingTenant] = useState<Tenant | null>(null);

  useEffect(() => {
    async function checkUserRoleAndLoad() {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        router.push("/login");
        return;
      }

      const { data: tenantMember, error: memberError } = await supabase
        .from("tenant_members")
        .select("role")
        .eq("user_id", user.id)
        .single();

      const role = tenantMember?.role?.toLowerCase();

      if (memberError || (role !== "super_admin" && role !== "admin")) {
        router.push("/dashboard");
        return;
      }

      try {
        const res = await fetch("/api/tenants");
        if (!res.ok) throw new Error("Failed to load tenants");
        const tenantsData: Tenant[] = await res.json();
        setTenants(tenantsData);
      } catch (err) {
        console.error("Error loading tenants", err);
      } finally {
        setLoading(false);
      }
    }
    checkUserRoleAndLoad();
  }, [router]);

  if (loading) return <p className="p-6">Loading...</p>;

  function handleEditTenant(tenant: Tenant) {
    setEditingTenant(tenant);
    setOpen(true);
  }

  async function handleDeleteTenant(id: string) {
    if (!confirm("Are you sure you want to delete this tenant?")) return;

    try {
      const res = await fetch(`/api/tenants/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed to delete tenant");
      setTenants((prev) => prev.filter((t) => t.id !== id));
    } catch (err) {
      console.error(err);
      alert("Failed to delete tenant");
    }
  }

  function handleTenantSaved(tenant: Tenant) {
    setTenants((prev) => {
      const index = prev.findIndex((t) => t.id === tenant.id);
      if (index !== -1) {
        const updated = [...prev];
        updated[index] = {
          ...tenant,
          projects:
            tenant.projects && tenant.projects.length > 0
              ? tenant.projects
              : prev[index].projects,
        };
        return updated;
      }
      return [...prev, tenant];
    });
    setEditingTenant(null);
  }

  return (
    <div className="p-6 space-y-6">
      <h1 className="text-2xl font-bold">My Tenants</h1>

      <Button
        onClick={() => {
          setEditingTenant(null);
          setOpen(true);
        }}
      >
        Create New Tenant
      </Button>

      <CreateTenantModal
        open={open}
        tenant={editingTenant}
        onClose={() => setOpen(false)}
        onCreated={handleTenantSaved}
      />

      {/* Tenant list */}
      <div className="space-y-3">
        {tenants.length === 0 ? (
          <p className="text-muted-foreground">No tenants found</p>
        ) : (
          tenants.map((t) =>
            t?.name ? (
              <Card key={t.id} className="w-full">
                <CardHeader className="flex justify-between items-center">
                  <CardTitle>
                    <a className="text-blue-600 underline">{t.name}</a>
                  </CardTitle>
                  <div className="flex space-x-2">
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => handleEditTenant(t)}
                    >
                      <Edit2 size={16} />
                    </Button>
                    <Button
                      size="sm"
                      variant="destructive"
                      onClick={() => handleDeleteTenant(t.id)}
                    >
                      <Trash2 size={16} />
                    </Button>
                  </div>
                </CardHeader>

                <div className="px-6 pb-2">
                  <h2 className="text-sm font-semibold mb-2">Projects:</h2>
                  {t.projects && t.projects.length > 0 ? (
                    <div className="space-y-3">
                      {t.projects.map((p) => (
                        <div
                          key={p.id}
                          className="border rounded-lg p-3 shadow-sm bg-gray-50"
                        >
                          <div>
                            <span className="font-semibold">Name:</span> {p.name}
                          </div>
                          {p.description && (
                            <div>
                              <span className="font-semibold">Description:</span>{" "}
                              {p.description}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-muted-foreground">No projects found.</p>
                  )}
                </div>

                <CardFooter>
                  <p className="text-sm text-muted-foreground">
                    Tenant ID: {t.id} {t.role ? `(${t.role})` : ""}
                  </p>
                </CardFooter>
              </Card>
            ) : null
          )
        )}
      </div>
    </div>
  );
}
