"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Card, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import CreateTenantModal from "../../components/CreateTenantModal";
import CreateProjectModal from "@/components/CreateProjectModal";
import { Edit2, Trash2 } from "lucide-react";
import { supabase } from "@/app/lib/supabase";
import { Project, Tenant } from "@/types/types";

export default function AdminDashboard() {
  const router = useRouter();

  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [loading, setLoading] = useState(true);

  const [userRole, setUserRole] = useState<string | null>(null);

  const [openTenantModal, setOpenTenantModal] = useState(false);
  const [editingTenant, setEditingTenant] = useState<Tenant | null>(null);

  const [openProjectModal, setOpenProjectModal] = useState(false);
  const [editingProject, setEditingProject] = useState<Project | null>(null);
  const [activeTenantId, setActiveTenantId] = useState<string | null>(null);

  useEffect(() => {
    async function checkUserRoleAndLoad() {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        router.push("/login");
        return;
      }

      // Fetch ALL tenant_member rows for this user (no .maybeSingle())
      const { data: tenantMembers, error: memberError } = await supabase
        .from("tenant_members")
        .select("role")
        .eq("user_id", user.id);

      const roles = tenantMembers?.map((m) => m.role?.toLowerCase()) || [];
      let role = "user";
      if (roles.includes("super_admin")) {
        role = "super_admin";
      } else if (roles.includes("admin")) {
        role = "admin";
      }
      console.log("All roles for current user:", roles, "Selected role:", role);

      if (memberError || (role !== "super_admin" && role !== "admin")) {
        router.push("/dashboard");
        return;
      }

      setUserRole(role);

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

  // Role flag: only super_admin can manage tenants
  const canManageTenants = userRole === "super_admin";

  // Tenant handlers
  function handleEditTenant(tenant: Tenant) {
    if (!canManageTenants) return;
    setEditingTenant(tenant);
    setOpenTenantModal(true);
  }

  async function handleDeleteTenant(id: string) {
    if (!canManageTenants) return;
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
    setOpenTenantModal(false);
  }

  // Project CRUD Handlers (no role restriction in this example)
  function handleAddProject(tenantId: string) {
    setEditingProject(null);
    setActiveTenantId(tenantId);
    setOpenProjectModal(true);
  }

  function handleEditProject(project: Project, tenantId: string) {
    setEditingProject(project);
    setActiveTenantId(tenantId);
    setOpenProjectModal(true);
  }

  async function handleDeleteProject(projectId: string, tenantId: string) {
    if (!confirm("Are you sure you want to delete this project?")) return;

    try {
      const res = await fetch("/api/projects", {
        method: "DELETE",
        body: JSON.stringify({ id: projectId }),
      });
      if (!res.ok) throw new Error("Failed to delete project");

      setTenants((prev) =>
        prev.map((t) =>
          t.id === tenantId
            ? {
                ...t,
                projects: t.projects?.filter((p) => p.id !== projectId) || [],
              }
            : t
        )
      );
    } catch (err) {
      console.error(err);
      alert("Failed to delete project");
    }
  }

  function handleProjectSaved(project: Project, tenantId: string) {
    setTenants((prev) =>
      prev.map((t) => {
        if (t.id !== tenantId) return t;
        const updatedProjects = t.projects ? [...t.projects] : [];
        const index = updatedProjects.findIndex((p) => p.id === project.id);
        if (index !== -1) {
          updatedProjects[index] = project;
        } else {
          updatedProjects.push(project);
        }
        return { ...t, projects: updatedProjects };
      })
    );
    setEditingProject(null);
    setActiveTenantId(null);
    setOpenProjectModal(false);
  }

  return (
    <div className="p-6 space-y-6">
      <h1 className="text-2xl font-bold">My Tenants</h1>

      {canManageTenants && (
        <Button
          onClick={() => {
            setEditingTenant(null);
            setOpenTenantModal(true);
          }}
        >
          Create New Tenant
        </Button>
      )}

      <CreateTenantModal
        open={openTenantModal}
        tenant={editingTenant}
        onClose={() => setOpenTenantModal(false)}
        onCreated={handleTenantSaved}
      />

      <CreateProjectModal
        open={openProjectModal}
        project={editingProject}
        tenantId={activeTenantId}
        onClose={() => setOpenProjectModal(false)}
        onSaved={handleProjectSaved}
      />

      <div className="space-y-3">
        {tenants.length === 0 ? (
          <p className="text-muted-foreground">No tenants found</p>
        ) : (
          tenants.map((t) =>
            t?.name ? (
              <Card key={t.id} className="w-full">
                <CardHeader className="flex justify-between items-center">
                  <CardTitle>
                    <a
                      className="text-blue-600 underline cursor-pointer"
                      onClick={() => router.push(`/dashboard/tenants/${t.id}`)}
                    >
                      {t.name}
                    </a>
                  </CardTitle>

                  <div className="flex space-x-2">
                    {canManageTenants && (
                      <>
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
                      </>
                    )}
                  </div>
                </CardHeader>

                {/* <div className="px-6 pb-2">
                  <h2 className="text-sm font-semibold mb-2 flex justify-between items-center">
                    Projects:
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleAddProject(t.id)}
                    >
                      + Add Project
                    </Button>
                  </h2>
                  {t.projects && t.projects.length > 0 ? (
                    <div className="space-y-3">
                      {t.projects.map((p) => (
                        <div
                          key={p.id}
                          className="border rounded-lg p-3 shadow-sm bg-gray-50 flex justify-between items-center"
                        >
                          <div>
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
                          <div className="flex space-x-2">
                            <Button
                              size="icon"
                              variant="ghost"
                              onClick={() => handleEditProject(p, t.id)}
                            >
                              <Edit2 size={14} />
                            </Button>
                            <Button
                              size="icon"
                              variant="destructive"
                              onClick={() => handleDeleteProject(p.id, t.id)}
                            >
                              <Trash2 size={14} />
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-muted-foreground">
                      No projects found.
                    </p>
                  )}
                </div> */}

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
