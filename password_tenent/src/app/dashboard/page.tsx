"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Card, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { supabase } from "@/app/lib/supabase";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import CreateProjectModal from "@/components/CreateProjectModal";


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
  const [tenantId, setTenantId] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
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

      const { data: tenantMembers, error: tenantError } = await supabase
        .from("tenant_members")
        .select("role, tenant_id")
        .eq("user_id", user.id);

      if (tenantError) {
        console.error("Error loading tenant info", tenantError);
        setLoading(false);
        return;
      }

      const tenantId =
        tenantMembers && tenantMembers.length > 0
          ? tenantMembers[0].tenant_id
          : null;
      setTenantId(tenantId);

      if (!tenantId) {
        setProjects([]);
        setLoading(false);
        return;
      }

      const { data: projectsData, error } = await supabase
        .from("projects")
        .select("*")
        .eq("tenant_id", tenantId);

      if (error) {
        console.error("Error loading projects", error);
        setProjects([]);
      } else {
        setProjects(projectsData || []);
      }

      setLoading(false);
    }

    checkRoleAndLoad();
  }, [router]);

  function handleSaved(project: Project) {
    setProjects((prev) => [...prev, project]); // update list
  }

  if (loading) return <p className="p-6">Loading...</p>;

  return (
    <div className="p-6 space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-2xl font-bold">My Dashboard</h1>
        <Button onClick={() => setModalOpen(true)}>+ Add Project</Button>
      </div>

      <CreateProjectModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        project={null}
        tenantId={tenantId}
        onSaved={handleSaved}
      />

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
