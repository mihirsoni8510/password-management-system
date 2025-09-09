"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Card, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { supabase } from "@/app/lib/supabase";
import Link from "next/link";

interface Project {
  id: string;
  tenant_id: string;
  name: string;
  description?: string;
  created_at: string;
}

export default function Dashboard() {
  const [projects, setProjects] = useState<Project[]>([]);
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

      // Get user's role and tenant for filtering
      const { data: tenantMembers, error: tenantError } = await supabase
        .from("tenant_members")
        .select("role, tenant_id")
        .eq("user_id", user.id);

      if (tenantError) {
        console.error("Error loading tenant info", tenantError);
        setLoading(false);
        return;
      }

      const roles = tenantMembers?.map((m) => m.role?.toLowerCase()) || [];
      let role = "user";
      if (roles.includes("super_admin")) {
        role = "super_admin";
      } else if (roles.includes("admin")) {
        role = "admin";
      }

      // Redirect super_admin to their dashboard
      if (role === "super_admin") {
        router.push("/admindashboard");
        return;
      }

      // Use the first tenant_id found
      const tenantId = tenantMembers && tenantMembers.length > 0 ? tenantMembers[0].tenant_id : undefined;
      if (!tenantId) {
        setProjects([]);
        setLoading(false);
        return;
      }

      // Fetch projects only for this tenant
      try {
        const { data: projectsData, error } = await supabase
          .from("projects")
          .select("*")
          .eq("tenant_id", tenantId);

        if (error) throw error;
        setProjects(projectsData || []);
      } catch (err) {
        console.error("Error loading projects", err);
        setProjects([]);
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
      {/* Project list */}
      <div className="space-y-3">
        {projects.length === 0 ? (
          <p className="text-muted-foreground">No projects found</p>
        ) : (
          projects.map((p) => (
            <Card key={p.id} className="w-full">
              <CardHeader>
                <CardTitle className="text-blue-600 underline">
                  <Link href={`/projects/${p.id}`}>{p.name}</Link>
                </CardTitle>
              </CardHeader>
              <CardFooter>
                <p className="text-sm text-muted-foreground">
                  Project ID: {p.id} | Tenant ID: {p.tenant_id}
                </p>
              </CardFooter>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}
