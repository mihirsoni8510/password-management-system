"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { Tenant } from "@/types/types";
import { Card, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export default function TenantProjectsPage() {
  const router = useRouter();
  const params = useParams(); // Get route params
  const tenantId = params?.id; // In App Router, [id] param is 'id'

  const [tenant, setTenant] = useState<Tenant | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchTenant() {
      if (!tenantId) return;

      try {
        const res = await fetch(`/api/tenants/${tenantId}`); // match your route.ts
        if (!res.ok) throw new Error("Failed to load tenant");

        const tenantData: Tenant = await res.json();
        setTenant(tenantData);
      } catch (err) {
        console.error(err);
        alert("Failed to load tenant");
      } finally {
        setLoading(false);
      }
    }

    fetchTenant();
  }, [tenantId]);

  if (loading) return <p className="p-6">Loading...</p>;
  if (!tenant) return <p className="p-6">Tenant not found.</p>;

  return (
    <div className="p-6 space-y-6">
      <h1 className="text-2xl font-bold">{tenant.name} Projects</h1>
      <Button onClick={() => router.back()}>Back to Tenants</Button>

      <div className="space-y-3 mt-4">
        {tenant.projects && tenant.projects.length > 0 ? (
          tenant.projects.map((p) => (
            <Card
              key={p.id}
              className="w-full cursor-pointer"
              onClick={() => router.push(`/projects/${p.id}`)}
            >
              <CardHeader>
                <CardTitle>{p.name}</CardTitle>
              </CardHeader>
              <div className="px-6 pb-2">
                {p.description && (
                  <p>
                    <span className="font-semibold">Description:</span>{" "}
                    {p.description}
                  </p>
                )}
              </div>
              <CardFooter>
                <p className="text-sm text-muted-foreground">
                  Project ID: {p.id}
                </p>
              </CardFooter>
            </Card>
          ))
        ) : (
          <p className="text-muted-foreground">
            No projects found for this tenant.
          </p>
        )}
      </div>
    </div>
  );
}
