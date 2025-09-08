"use client";

import { useEffect, useState } from "react";
import { Card, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import CreateTenantModal from "../../components/CreateTenantModal";

interface Project {
  id: string;
  tenant_id: string;
  name: string;
  description?: string;
  created_at: string;
}

interface Tenant {
  id: string;
  name: string;
  role?: string;
  projects?: Project[];
}

export default function Dashboard() {
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    async function loadTenants() {
      try {
        // Fetch tenants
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

    loadTenants();
  }, []);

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

      {/* Tenant list with projects */}
      <div className="space-y-3">
        {tenants.length === 0 ? (
          <p className="text-muted-foreground">No tenants found</p>
        ) : (
          tenants.map((t) =>
            t?.name ? ( // check that t and t.name exist
              <Card key={t.id} className="w-full">
                <CardHeader>
                  <CardTitle>
                    <a className="text-blue-600 underline">{t.name}</a>
                  </CardTitle>
                </CardHeader>

                {/* Project list */}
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
                            <span className="font-semibold">Name:</span>{" "}
                            {p.name}
                          </div>
                          {p.description && (
                            <div>
                              <span className="font-semibold">
                                Description:
                              </span>{" "}
                              {p.description}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-muted-foreground">
                      No projects found.
                    </p>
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
