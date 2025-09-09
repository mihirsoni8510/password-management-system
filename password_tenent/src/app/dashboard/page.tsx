"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Card, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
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

export default function Dashboard() {
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  useEffect(() => {
    async function checkRoleAndLoad() {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        router.push("/login");
        return;
      }

      const { data: tenantMember } = await supabase
        .from("tenant_members")
        .select("role")
        .eq("user_id", user.id)
        .maybeSingle();

      const role = tenantMember?.role?.toLowerCase() || "";
      if (role === "super_admin" || role === "admin") {
        router.push("/admindashboard");

        return;
      }

      // Fetch tenants for regular user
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
    checkRoleAndLoad();
  }, [router]);

  if (loading) return <p className="p-6">Loading...</p>;

  return (
    <div className="p-6 space-y-6">
      <h1 className="text-2xl font-bold">My Dashboard</h1>

      {/* Tenant list */}
      <div className="space-y-3">
        {tenants.length === 0 ? (
          <p className="text-muted-foreground">No tenants found</p>
        ) : (
          tenants.map((t) =>
            t?.name ? (
              <Card key={t.id} className="w-full">
                <CardHeader>
                  <CardTitle className="text-blue-600 underline">
                    {t.name}
                  </CardTitle>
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
