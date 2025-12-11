"use client";

import { useEffect, useState, useCallback, useMemo } from "react";
import { useParams, useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import CreateProjectModal from "@/components/CreateProjectModal";
import CreateCredentialsModal from "@/components/CreateCredentialModal";
import { toast } from "sonner";
import { Project, Credential, User } from "@/types/types";
import { getProjectDetails } from "@/actions/dashboard";
import { deleteCredential } from "@/actions/credentials";
import { useCredentials, useDeleteCredential } from "@/hooks/useCredentials";
import ProjectGrantPermissionModal from "@/components/ProjectGrantPermissionModal";
import { supabase } from "@/lib/supabase";
import { useSession } from '@/components/providers/session-provider';
import { getCachedRole, setCachedRole } from '@/lib/roleCache';
import { ProjectMetadata } from "@/components/ProjectSection";
import { CredentialsTable } from "@/components/CredentialsTable";
import { PermissionModal } from "@/components/CredentialsSection";


// Constants
const DELETE_CONFIRM_TEXT = "delete my credential";
const PROJECT_DELETE_CONFIRM_TEXT = "delete my project";

export default function ProjectDetails() {
  const { id, proid } = useParams();
  const router = useRouter();
  const { user, loading: sessionLoading } = useSession();

  const [project, setProject] = useState<Project | null>(null);
  const [loading, setLoading] = useState(true);
  const [role, setRole] = useState<string | null>(null);
  const { data: credentials = [], isLoading: credLoading } = useCredentials(proid as string);
  const deleteCredentialMutation = useDeleteCredential();
  const [editOpen, setEditOpen] = useState(false);
  const [credOpen, setCredOpen] = useState(false);
  const [editingCred, setEditingCred] = useState<Credential | null>(null);
  const [permissionCred, setPermissionCred] = useState<Credential | null>(null);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deleteProjectName, setDeleteProjectName] = useState("");
  const [deleteConfirmText, setDeleteConfirmText] = useState("");
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [deleteCredModalOpen, setDeleteCredModalOpen] = useState(false);
  const [deleteCred, setDeleteCred] = useState<Credential | null>(null);
  const [deleteCredConfirmText, setDeleteCredConfirmText] = useState("");
  const [deleteCredLoading, setDeleteCredLoading] = useState(false);
  const [assignUsers, setAssignUsers] = useState<User[]>([]);
  const [showAssignModal, setShowAssignModal] = useState(false);

  const FullscreenLoader = () => (
    <div className="p-6 space-y-6 animate-pulse">
      <div className="h-8 bg-gray-200 rounded w-64"></div>
      <div className="border p-3 rounded space-y-2">
        <div className="h-6 bg-gray-200 rounded w-32"></div>
        <div className="h-4 bg-gray-200 rounded w-48"></div>
        <div className="h-4 bg-gray-200 rounded w-48"></div>
      </div>
      <div className="space-y-3">
        <div className="h-6 bg-gray-200 rounded w-40"></div>
        <div className="h-64 bg-gray-200 rounded"></div>
      </div>
    </div>
  );

  // Memoized user role fetching with cache
  const fetchUserRole = useCallback(async () => {
    if (!user) {
      setRole(null);
      return;
    }

    // Check cache first
    const cachedRole = getCachedRole(user.id);
    if (cachedRole) {
      setRole(cachedRole);
      return;
    }

    const { data: tenantMembers, error } = await supabase
      .from("tenant_members")
      .select("role")
      .eq("user_id", user.id);
    if (error || !tenantMembers) {
      setRole(null);
      return;
    }

    let userRole = "user";
    if (tenantMembers.some((m) => m.role === "super_admin")) {
      userRole = "super_admin";
    } else if (tenantMembers.some((m) => m.role === "admin")) {
      userRole = "admin";
    }

    setRole(userRole);
    setCachedRole(user.id, userRole);
  }, [user]);

  useEffect(() => {
    if (!sessionLoading) {
      fetchUserRole();
    }
  }, [fetchUserRole, sessionLoading]);

  // Memoized project fetching
  const fetchProject = useCallback(async () => {
    try {
      setLoading(true);
      const data = await getProjectDetails(proid as string);
      if (data && !('error' in data)) {
        setProject(data.project);
      } else {
        toast.error(data?.error || 'Failed to load project');
      }
    } catch (error) {
      console.error('Error loading project:', error);
      toast.error('Failed to load project');
    } finally {
      setLoading(false);
    }
  }, [proid]);

  useEffect(() => {
    if (proid) fetchProject();
  }, [proid, fetchProject]);

  const openDeleteModal = useCallback(() => {
    setDeleteModalOpen(true);
    setDeleteProjectName("");
    setDeleteConfirmText("");
  }, []);

  const closeDeleteModal = useCallback(() => {
    setDeleteModalOpen(false);
    setDeleteProjectName("");
    setDeleteConfirmText("");
    setDeleteLoading(false);
  }, []);

  const handleDeleteProject = useCallback(async () => {
    if (!project) return;

    if (
      deleteProjectName !== project.name ||
      deleteConfirmText !== PROJECT_DELETE_CONFIRM_TEXT
    ) {
      return;
    }

    setDeleteLoading(true);

    try {
      const { error } = await supabase
        .from('projects')
        .delete()
        .eq('id', proid);

      if (error) throw error;

      toast.success('Project deleted successfully');
      router.push(`/dashboard/${id}`);
    } catch (error) {
      console.error('Error deleting project:', error);
      toast.error(error instanceof Error ? error.message : 'Failed to delete project');
      setDeleteLoading(false);
    }
  }, [project, deleteProjectName, deleteConfirmText, proid, router, id]);

  // Memoized credential modal handlers
  const openDeleteCredModal = useCallback((cred: Credential) => {
    setDeleteCred(cred);
    setDeleteCredConfirmText("");
    setDeleteCredModalOpen(true);
  }, []);

  const closeDeleteCredModal = useCallback(() => {
    setDeleteCred(null);
    setDeleteCredConfirmText("");
    setDeleteCredLoading(false);
    setDeleteCredModalOpen(false);
  }, []);

  const handleDeleteCredConfirm = useCallback(async () => {
    if (!deleteCred) return;

    if (deleteCredConfirmText !== DELETE_CONFIRM_TEXT) {
      return;
    }

    setDeleteCredLoading(true);

    try {
      await deleteCredentialMutation.mutateAsync({
        id: deleteCred.id,
        projectId: proid as string
      });
      closeDeleteCredModal();
      toast.success('Credential deleted successfully');
    } catch (error) {
      console.error('Error deleting credential:', error);
      toast.error(error instanceof Error ? error.message : 'Failed to delete credential');
      setDeleteCredLoading(false);
    }
  }, [deleteCred, deleteCredConfirmText, proid, closeDeleteCredModal, deleteCredentialMutation]);

  // Memoized computed values
  const isDeleteEnabled = useMemo(() => {
    return project &&
      deleteProjectName === project.name &&
      deleteConfirmText === PROJECT_DELETE_CONFIRM_TEXT;
  }, [project, deleteProjectName, deleteConfirmText]);

  const isCredDeleteEnabled = useMemo(() => {
    return deleteCredConfirmText === DELETE_CONFIRM_TEXT;
  }, [deleteCredConfirmText]);

  const isAdminOrSuperAdmin = useMemo(() => {
    return role === "admin" || role === "super_admin";
  }, [role]);

  const handleAssignUsers = useCallback((users: User[]) => {
    setAssignUsers(users);
    setShowAssignModal(true);
  }, []);

  // Early returns
  if (loading || sessionLoading) return <FullscreenLoader />;
  if (!project) return <p className="p-6">Project not found</p>;

  return (
    <div className="p-6 space-y-6">
      {/* Project Info */}
      <div className="flex justify-between items-center">
        <h1 className="text-2xl font-bold">{project.name} Dashboard</h1>
        {isAdminOrSuperAdmin && (
          <Button variant="destructive" onClick={openDeleteModal}>
            Delete Project
          </Button>
        )}
      </div>

      <CreateProjectModal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        project={project}
        tenantId={project.tenant_id}
        onSaved={(updated) => setProject(updated)}
      />

      {/* Delete Project Modal */}
      {deleteModalOpen && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 w-screen h-screen overflow-hidden" style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, margin: 0, padding: 0 }}>
          <Card className="p-9 w-[500px] max-w-[90vw] overflow-hidden border-0 shadow-xl">
            <div className="space-y-6">
              <div className="space-y-2">
                <h2 className="text-xl font-semibold text-gray-900">
                  Delete Project
                </h2>
                <p className="text-gray-600">
                  This will permanently delete the project and related resources
                  like Deployments, Domains and Environment Variables.
                </p>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    To confirm, type &quot;{project?.name}&quot;
                  </label>
                  <input
                    type="text"
                    value={deleteProjectName}
                    onChange={(e) => setDeleteProjectName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && isDeleteEnabled && !deleteLoading) {
                        handleDeleteProject();
                      }
                    }}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-red-500"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    To confirm, type &quot;{PROJECT_DELETE_CONFIRM_TEXT}&quot;
                  </label>
                  <input
                    type="text"
                    value={deleteConfirmText}
                    onChange={(e) => setDeleteConfirmText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && isDeleteEnabled && !deleteLoading) {
                        handleDeleteProject();
                      }
                    }}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-red-500"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-4 pt-2">
                <Button
                  variant="outline"
                  onClick={closeDeleteModal}
                  disabled={deleteLoading}
                  className="min-w-[100px]"
                >
                  Cancel
                </Button>
                <Button
                  variant="destructive"
                  onClick={handleDeleteProject}
                  disabled={!isDeleteEnabled || deleteLoading}
                  className={`min-w-[120px] ml-4 ${!isDeleteEnabled ? "opacity-50 cursor-not-allowed" : ""}`}
                >
                  {deleteLoading ? "Deleting..." : "Delete Project"}
                </Button>
              </div>
            </div>
          </Card>
        </div>
      )}

      {/* Delete Credential Modal */}
      {deleteCredModalOpen && deleteCred && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <Card className="p-6 px-7 w-[500px] max-w-[90vw]">
            <div className="space-y-4">
              <div>
                <h2 className="text-xl font-semibold text-gray-900">
                  Delete Credential
                </h2>
                <p className="text-gray-600 mt-2">
                  This will permanently delete the credential for{" "}
                  <span className="font-medium">{deleteCred.service_name}</span>
                  .
                </p>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  To confirm, type &quot;{DELETE_CONFIRM_TEXT}&quot;
                </label>
                <input
                  type="text"
                  value={deleteCredConfirmText}
                  onChange={(e) => setDeleteCredConfirmText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && isCredDeleteEnabled && !deleteCredLoading) {
                      handleDeleteCredConfirm();
                    }
                  }}
                  className="w-118 px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-red-500"
                />
              </div>

              <div className="flex justify-end space-x-3 pt-4 gap-3">
                <Button
                  variant="outline"
                  onClick={closeDeleteCredModal}
                  disabled={deleteCredLoading}
                >
                  Cancel
                </Button>
                <Button
                  variant="destructive"
                  onClick={handleDeleteCredConfirm}
                  disabled={!isCredDeleteEnabled || deleteCredLoading}
                  className={`${!isCredDeleteEnabled
                    ? "opacity-50 cursor-not-allowed"
                    : ""
                    }`}
                >
                  {deleteCredLoading ? "Deleting..." : "Delete Credential"}
                </Button>
              </div>
            </div>
          </Card>
        </div>
      )}

      {/* Project Metadata */}
      <ProjectMetadata
        project={project}
        isAdminOrSuperAdmin={isAdminOrSuperAdmin}
        onEdit={() => setEditOpen(true)}
        onAssignUsers={handleAssignUsers}
      />

      {/* Credentials Section */}
      <div className="mt-6">
        <div className="flex justify-between items-center mb-3">
          <h2 className="text-xl font-semibold">Credentials</h2>
          {isAdminOrSuperAdmin && (
            <Button
              onClick={() => {
                setEditingCred(null);
                setCredOpen(true);
              }}
            >
              Add Credential
            </Button>
          )}
        </div>

        <CredentialsTable
          credentials={credentials}
          isLoading={credLoading}
          isAdminOrSuperAdmin={isAdminOrSuperAdmin}
          onEdit={(cred) => {
            setEditingCred(cred);
            setCredOpen(true);
          }}
          onDelete={openDeleteCredModal}
          onManagePermissions={setPermissionCred}
        />
      </div>

      <CreateCredentialsModal
        open={credOpen}
        credential={editingCred}
        projectId={typeof proid === "string" ? proid : ""} // pass proid
        onClose={() => setCredOpen(false)}
        onSaved={() => { }}
      />

      {permissionCred && (
        <PermissionModal
          credential={permissionCred}
          onClose={() => setPermissionCred(null)}
        />
      )}
      {showAssignModal && proid && (
        <ProjectGrantPermissionModal
          projectId={proid as string}
          users={assignUsers}
          open={showAssignModal}
          fixedRole={"view"}
          onClose={() => setShowAssignModal(false)}
        />
      )}
    </div>
  );
}
