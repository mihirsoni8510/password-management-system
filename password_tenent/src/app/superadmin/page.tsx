"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import CreateTenantModal from "../../components/CreateTenantModal";
import CreateProjectModal from "@/components/CreateProjectModal";
import { Edit2, Trash2 } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { Project, Tenant, TenantMember } from "@/types/types";
import { toast } from "sonner";
import {
  createTenantAndInvite,
  updateTenant,
  deleteTenant,
} from "@/actions/admin";
import { useSession } from '@/components/providers/session-provider';
import { Loading } from "@/components/ui/loading";

export default function AdminDashboard() {
  const { user, loading: sessionLoading } = useSession();
  const router = useRouter();

  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [loading, setLoading] = useState(true);
  const [userRole, setUserRole] = useState<string | null>(null);
  const [userName, setUserName] = useState<string | null>(null);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  
  // Track if role check has been completed for current user
  const roleCheckedRef = useRef<string | null>(null);

  const [openTenantModal, setOpenTenantModal] = useState(false);
  const [editingTenant, setEditingTenant] = useState<Tenant | null>(null);

  const [openProjectModal, setOpenProjectModal] = useState(false);
  const [editingProject, setEditingProject] = useState<Project | null>(null);
  const [activeTenantId, setActiveTenantId] = useState<string | null>(null);

  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deletingTenant, setDeletingTenant] = useState<Tenant | null>(null);
  const [deleteTenantName, setDeleteTenantName] = useState("");
  const [deleteConfirmText, setDeleteConfirmText] = useState("");
  const [deleteLoading, setDeleteLoading] = useState(false);

  async function checkUserRoleAndLoad() {
    try {
      if (!user) {
        router.push("/login");
        return;
      }
      
      // Prevent redundant loading if already checked for this user
      if (roleCheckedRef.current === user.id && userRole && !loading) {
        return;
      }
      
      setLoading(true);
      setUserName(user.user_metadata?.full_name || user.email || "Admin");
      setCurrentUserId(user.id);
      roleCheckedRef.current = user.id;
      const { data: tenantMembers, error: membersError } = await supabase
        .from("tenant_members")
        .select("role")
        .eq("user_id", user.id);
      if (membersError) {
        toast.error(membersError.message);
        return;
      }
      const isSuperAdmin =
        tenantMembers?.some((m: Pick<TenantMember, "role">) => m.role === "super_admin") ?? false;
      if (!isSuperAdmin) {
        router.push("/dashboard");
        return;
      }
      setUserRole("super_admin");
      await loadTenants(user.id);
    } catch (err) {
      console.error("Error checking user role:", err);
      toast.error("Failed to load dashboard");
    } finally {
      setLoading(false);
    }
  }

  const loadTenants = async (userId: string) => {
    try {
      setLoading(true);

      const { data: tenantsData, error } = await supabase
        .from("tenants")
        .select("*, tenant_members(user_id, role), projects(*, credentials(count))");

      if (error) throw error;

      const tenantsWithRole = tenantsData?.map((tenant) => ({
        ...tenant,
        role:
          tenant.tenant_members?.find(
            (m: Pick<TenantMember, "user_id" | "role">) => m.user_id === userId
          )?.role ||
          null,
      })) || [];

      const sortedTenants = tenantsWithRole.sort((a, b) => {
        if (a.role === "super_admin" && b.role !== "super_admin") return -1;
        if (b.role === "super_admin" && a.role !== "super_admin") return 1;
        return a.name.localeCompare(b.name);
      });

      setTenants(sortedTenants);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to load tenants";
      console.error("Error loading tenants:", err);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!sessionLoading && user?.id) {
      checkUserRoleAndLoad();
    }
  }, [sessionLoading, user?.id]); // Use user.id instead of user object to prevent unnecessary re-runs

  if (sessionLoading) return <Loading className="p-6" />;

  const canManageTenants = userRole === "super_admin";

  async function handleSaveTenant(
    tenant: Omit<Tenant, "id"> & { id?: string }
  ) {
    try {
      let result;

      if (tenant.id) {
        const { id, ...updateData } = tenant;
        result = await updateTenant(id, updateData);
      } else {
        result = await createTenantAndInvite(tenant);
      }

      if ("error" in result) {
        toast.error(result.error);
        return false;
      }

      toast.success(`Tenant ${tenant.id ? "updated" : "created"} successfully`);
      await loadTenants(currentUserId || ""); // reload tenants with correct user id so roles compute correctly
      return true;
    } catch (error) {
      console.error("Error saving tenant:", error);
      toast.error("Failed to save tenant");
      return false;
    }
  }

  function handleEditTenant(tenant: Tenant) {
    if (!canManageTenants) return;
    setEditingTenant(tenant);
    setOpenTenantModal(true);
  }

  function openDeleteModal(tenant: Tenant) {
    if (!canManageTenants) return;

    if (tenant.role === "super_admin") {
      toast.error("Cannot delete Super Admin", {
        description: "Super Admin tenants cannot be deleted.",
      });
      return;
    }

    setDeletingTenant(tenant);
    setDeleteModalOpen(true);
    setDeleteTenantName("");
    setDeleteConfirmText("");
  }

  function closeDeleteModal() {
    setDeleteModalOpen(false);
    setDeletingTenant(null);
    setDeleteTenantName("");
    setDeleteConfirmText("");
  }

  async function handleDeleteTenant() {
    if (!deletingTenant) return;
    if (deleteConfirmText !== "delete my tenant") return;

    setDeleteLoading(true);
    try {
      const result = await deleteTenant(deletingTenant.id);
      if ("error" in result) throw new Error(result.error);

      await loadTenants(currentUserId || "");
      toast.success("Tenant deleted successfully");
      closeDeleteModal();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to delete tenant";
      console.error("Error deleting tenant:", err);
      toast.error(message);
    } finally {
      setDeleteLoading(false);
    }
  }

  function handleTenantSaved(tenant: Tenant | null) {
    if (!tenant || !tenant.id) return;

    setTenants((prev) => {
      const index = prev.findIndex((t) => t.id === tenant.id);
      if (index !== -1) {
        const updated = [...prev];
        updated[index] = { ...tenant };
        return updated;
      }
      return [...prev, tenant];
    });

    setEditingTenant(null);
    setOpenTenantModal(false);
  }

  function handleProjectSaved(project: Project) {
    setTenants((prev) =>
      prev.map((t) => {
        if (t.id !== activeTenantId) return t;
        const updatedProjects = t.projects ? [...t.projects] : [];
        const index = updatedProjects.findIndex((p) => p.id === project.id);
        if (index !== -1) updatedProjects[index] = project;
        else updatedProjects.push(project);
        return { ...t, projects: updatedProjects };
      })
    );
    setEditingProject(null);
    setActiveTenantId(null);
    setOpenProjectModal(false);
  }

  const isDeleteEnabled =
    deletingTenant &&
    deleteTenantName === deletingTenant.name &&
    deleteConfirmText === "delete my tenant";

  return (
    <div className="p-6 space-y-6">
      <h1 className="text-2xl font-bold">Super Admin Dashboard</h1>

      {userRole && (
        <div className="text-right">
          <p className="font-medium text-gray-700">
            {userRole.toUpperCase()} • {userName || "Admin"}
          </p>
        </div>
      )}

      {canManageTenants && (
        <div className="flex gap-3">
          <Button
            onClick={() => {
              setEditingTenant(null);
              setOpenTenantModal(true);
            }}
          >
            Create New Workspace
          </Button>
        </div>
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

      {/* Delete Modal */}
      {deleteModalOpen && deletingTenant && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <Card className="p-6 w-[500px] max-w-[90vw] px-8">
            <div className="space-y-4">
              <div>
                <h2 className="text-xl font-semibold text-gray-900">
                  Delete Tenant
                </h2>
                <p className="text-gray-600 mt-2">
                  This will permanently delete the tenant &quot;
                  {deletingTenant.name}&quot; and all related resources.
                </p>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    To confirm, type &quot;{deletingTenant.name}&quot;
                  </label>
                  <input
                    type="text"
                    value={deleteTenantName}
                    onChange={(e) => setDeleteTenantName(e.target.value)}
                    className="w-118 px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-red-500"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    To confirm, type &quot;delete my tenant&quot;
                  </label>
                  <input
                    type="text"
                    value={deleteConfirmText}
                    onChange={(e) => setDeleteConfirmText(e.target.value)}
                    className="w-118 px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-red-500"
                  />
                </div>
              </div>

              <div className="flex justify-end space-x-3 pt-4 gap-3">
                <Button
                  variant="outline"
                  onClick={closeDeleteModal}
                  disabled={deleteLoading}
                >
                  Cancel
                </Button>
                <Button
                  variant="destructive"
                  onClick={handleDeleteTenant}
                  disabled={!isDeleteEnabled || deleteLoading}
                  className={`${!isDeleteEnabled ? "opacity-50 cursor-not-allowed" : ""}`}
                >
                  {deleteLoading ? "Deleting..." : "Delete Tenant"}
                </Button>
              </div>
            </div>
          </Card>
        </div>
      )}

      <div className="space-y-3">
        {tenants.length === 0 ? (
          <p className="text-muted-foreground">No tenants found</p>
        ) : (
          tenants
            .filter((t) => t && t.id && t.name)
            .map((t) => (
              <Card
                key={t.id}
                className="w-full cursor-pointer hover:shadow-md transition"
                onClick={() => router.push(`/dashboard/${t.id}`)}
              >
                <CardHeader className="flex justify-between items-center">
                  <CardTitle className="flex items-center">
                    {t.name}
                    {t.role === "super_admin" && (
                      <span className="ml-2 text-xs px-2 py-1 bg-yellow-200 text-yellow-800 rounded-full">
                        SUPER ADMIN
                      </span>
                    )}
                  </CardTitle>
                  <div className="flex gap-2.5">
                    {canManageTenants && t.role !== "super_admin" && (
                      <>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="px-3"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleEditTenant(t);
                          }}
                        >
                          <Edit2 size={16} />
                        </Button>
                        <Button
                          size="sm"
                          variant="destructive"
                          className="px-3"
                          onClick={(e) => {
                            e.stopPropagation();
                            openDeleteModal(t);
                          }}
                        >
                          <Trash2 size={16} />
                        </Button>
                      </>
                    )}
                  </div>
                </CardHeader>
              </Card>
            ))
        )}
      </div>
    </div>
  );
}
