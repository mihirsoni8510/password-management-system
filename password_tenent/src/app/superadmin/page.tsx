"use client";

import { useState, useEffect, useRef, useCallback, useMemo } from "react";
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

export default function AdminDashboard() {
  const { user, loading: sessionLoading } = useSession();
  const router = useRouter();
  const roleCheckedRef = useRef<string | null>(null);

  const [userRole, setUserRole] = useState<string | null>(null);
  const [userName, setUserName] = useState<string | null>(null);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [tenants, setTenants] = useState<Tenant[]>([]);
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

  // Memoized permission check
  const canManageTenants = useMemo(() => userRole === "super_admin", [userRole]);

  // Memoized delete validation
  const isDeleteEnabled = useMemo(() =>
    deletingTenant &&
    deleteTenantName === deletingTenant.name &&
    deleteConfirmText === "delete my tenant",
    [deletingTenant, deleteTenantName, deleteConfirmText]
  );

  // Load tenants function
  const loadTenants = useCallback(async (userId: string) => {
    try {
      const { data: tenantsData, error } = await supabase
        .from("tenants")
        .select("*, tenant_members(user_id, role), projects(*, credentials(count))");

      if (error) throw error;

      const tenantsWithRole = tenantsData?.map((tenant) => ({
        ...tenant,
        role:
          tenant.tenant_members?.find(
            (m: Pick<TenantMember, "user_id" | "role">) => m.user_id === userId
          )?.role || null,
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
    }
  }, []);

  // Check user role and load data
  const checkUserRoleAndLoad = useCallback(async () => {
    try {
      if (!user) {
        router.push("/login");
        return;
      }

      // Prevent redundant loading if already checked for this user
      if (roleCheckedRef.current === user.id && userRole) {
        return;
      }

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
    }
  }, [user, router, userRole, loadTenants]);

  // Effect to load data when session is ready
  useEffect(() => {
    if (!sessionLoading && user?.id) {
      checkUserRoleAndLoad();
    }
  }, [sessionLoading, user?.id, checkUserRoleAndLoad]);

  // Tenant operations
  const handleSaveTenant = useCallback(async (tenant: Omit<Tenant, "id"> & { id?: string }) => {
    try {
      const result = tenant.id
        ? await updateTenant(tenant.id, { name: tenant.name })
        : await createTenantAndInvite(tenant);

      if ("error" in result) {
        toast.error(result.error);
        return false;
      }

      toast.success(`Tenant ${tenant.id ? "updated" : "created"} successfully`);
      await loadTenants(currentUserId || "");
      return true;
    } catch (error) {
      console.error("Error saving tenant:", error);
      toast.error("Failed to save tenant");
      return false;
    }
  }, [currentUserId, loadTenants]);

  const handleEditTenant = useCallback((tenant: Tenant) => {
    if (!canManageTenants) return;
    setEditingTenant(tenant);
    setOpenTenantModal(true);
  }, [canManageTenants]);

  const openDeleteModal = useCallback((tenant: Tenant) => {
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
  }, [canManageTenants]);

  const closeDeleteModal = useCallback(() => {
    setDeleteModalOpen(false);
    setDeletingTenant(null);
    setDeleteTenantName("");
    setDeleteConfirmText("");
  }, []);

  const handleDeleteTenant = useCallback(async () => {
    const tenantId = deletingTenant?.id;
    if (!tenantId || deleteConfirmText !== "delete my tenant") return;

    setDeleteLoading(true);
    try {
      const result = await deleteTenant(tenantId);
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
  }, [deletingTenant, deleteConfirmText, currentUserId, loadTenants, closeDeleteModal]);

  const handleTenantSaved = useCallback((tenant: Tenant | null) => {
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
  }, []);

  const handleProjectSaved = useCallback((project: Project) => {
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
  }, [activeTenantId]);

  const handleCreateTenant = useCallback(() => {
    setEditingTenant(null);
    setOpenTenantModal(true);
  }, []);

  const handleTenantClick = useCallback((tenantId: string) => {
    router.push(`/dashboard/${tenantId}`);
  }, [router]);

  return (
    <div className="p-4 sm:p-6 space-y-4 sm:space-y-6 overflow-hidden">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <h1 className="text-2xl font-bold">Super Admin Dashboard</h1>

        {userRole && (
          <div className="text-left sm:text-right">
            <p className="font-medium text-gray-700 text-sm sm:text-base">
              {userRole.toUpperCase()} • {userName || "Admin"}
            </p>
          </div>
        )}
      </div>

      {canManageTenants && (
        <div className="flex w-full sm:w-auto">
          <Button onClick={handleCreateTenant} className="w-full sm:w-auto !text-white">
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
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-red-500"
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
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-red-500"
                  />
                </div>
              </div>

              <div className="flex flex-col sm:flex-row justify-end space-y-2 sm:space-y-0 sm:space-x-3 pt-4 sm:gap-0 gap-1">
                <Button
                  variant="outline"
                  onClick={closeDeleteModal}
                  disabled={deleteLoading}
                  className="w-full sm:w-auto order-2 sm:order-1"
                >
                  Cancel
                </Button>
                <Button
                  variant="destructive"
                  onClick={handleDeleteTenant}
                  disabled={!isDeleteEnabled || deleteLoading}
                  className={`w-full sm:w-auto order-1 sm:order-2 ${!isDeleteEnabled ? "opacity-50 cursor-not-allowed !text-white" : "!text-white"}`}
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
                onClick={() => t.id && handleTenantClick(t.id)}
              >
                <CardHeader className="flex justify-between items-center">
                  <CardTitle className="flex items-center">
                    {t.name}
                    {t.role === "super_admin" && (
                      <span className="ml-2 px-2 py-1 bg-yellow-200 text-yellow-800 rounded-full">
                        SUPER ADMIN
                      </span>
                    )}
                  </CardTitle>
                  <div className="flex gap-2">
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
                          <Trash2 size={16} className="text-white" />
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
