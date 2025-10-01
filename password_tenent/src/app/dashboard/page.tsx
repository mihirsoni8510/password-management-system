"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { supabase } from "@/lib/supabase";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import CreateProjectModal from "@/components/CreateProjectModal";

import { Project } from "@/types/types";

export default function Dashboard() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [tenantId, setTenantId] = useState<string | null>(null);
  const [role, setRole] = useState<string | null>(null);
  const [projectModalOpen, setProjectModalOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<Project | null>(null);
  const [userName, setUserName] = useState<string | null>(null);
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

      setUserName(
        user.user_metadata?.full_name || user.email || "Unknown User"
      );

      const { data: tenantMembers, error: tenantError } = await supabase
        .from("tenant_members")
        .select("role, tenant_id")
        .eq("user_id", user.id);

      if (tenantError) {
        console.error("Error loading tenant info", tenantError);
        setLoading(false);
        return;
      }

      if (tenantMembers && tenantMembers.length > 0) {
        if (tenantMembers.some((m) => m.role === "super_admin")) {
          setRole("super_admin");
        } else if (tenantMembers.some((m) => m.role === "admin")) {
          setRole("admin");
        } else {
          setRole("user");
        }
      } else {
        setRole("user");
      }

      const tenantId =
        tenantMembers && tenantMembers.length > 0
          ? tenantMembers[0].tenant_id
          : null;
      setTenantId(tenantId);

      // If we know the tenant, redirect to the tenant-specific dashboard
      if (tenantId) {
        router.replace(`/dashboard/${tenantId}`);
        return; // stop further loading of this generic page
      }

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
    setProjects((prev) => {
      const exists = prev.find((p) => p.id === project.id);
      if (exists) {
        return prev.map((p) => (p.id === project.id ? project : p));
      } else {
        return [...prev, project];
      }
    });
    setProjectModalOpen(false);
    setEditingProject(null);
  }

  if (loading) return <p className="p-6">Loading...</p>;

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center gap-4">
        <h1 className="text-2xl font-bold">My Dashboard</h1>

        <div className="flex items-center gap-4">
          <span className="text-sm text-gray-600">Name: {userName}</span>

          {/* Only show Add Project button for admin and super_admin */}
          {(role === "admin" || role === "super_admin") && (
            <Button
              onClick={() => {
                setEditingProject(null);
                setProjectModalOpen(true);
              }}
            >
              + Add Project
            </Button>
          )}
        </div>
      </div>

      {/* Create/Edit Project Modal */}
      {(role === "admin" || role === "super_admin") && (
        <CreateProjectModal
          open={projectModalOpen}
          onClose={() => {
            setProjectModalOpen(false);
            setEditingProject(null);
          }}
          project={editingProject}
          tenantId={tenantId}
          onSaved={handleSaved}
        />
      )}

      {/* Projects List */}
      <div className="space-y-3">
        {projects.length === 0 ? (
          <p className="text-muted-foreground">No projects found</p>
        ) : (
          projects.map((p) => (
            <Card key={p.id} className="w-full">
              <CardHeader className="flex justify-between items-center">
                <CardTitle className="text-blue-600 underline">
                  <Link href={`/dashboard/${tenantId}/projects/${p.id}`}>
                    {p.name}
                  </Link>
                </CardTitle>
              </CardHeader>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}
