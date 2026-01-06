"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState, useCallback, useMemo } from "react";
import { useParams, useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import CreateProjectModal from "@/components/CreateProjectModal";
import CreateCredentialsModal from "@/components/Credentials/CreateCredentialModal";
import { toast } from "sonner";
import { Project, Credential, User } from "@/types/types";
import { getProjectDetails } from "@/actions/dashboard";
import { useCredentials, useDeleteCredential } from "@/hooks/useCredentials";
import { supabase } from "@/lib/supabase";
import { useSession } from '@/components/providers/session-provider';
import { ProjectMetadata } from "@/components/ProjectSection";
import { CredentialsTable } from "@/components/Credentials/CredentialsTable";
import { PermissionModal } from "@/components/CredentialsSection";
import { useUserRole } from "@/hooks/useUserRole";
import { DeleteConfirmationModal } from "@/components/DeleteConfirmationModal";
import { ProjectDetailsLoader } from "@/components/ui/FullscreenLoader";
import ProjectPermissionModal from "@/components/ProjectPermissionModal";

// Constants
const DELETE_CONFIRM_TEXT = "delete my credential";
const PROJECT_DELETE_CONFIRM_TEXT = "delete my project";

export default function ProjectDetails() {
  const { id: tenantId, proid } = useParams();
  const router = useRouter();
  const { user, loading: sessionLoading } = useSession();
  const queryClient = useQueryClient();

  const [project, setProject] = useState<Project | null>(null);
  const [loading, setLoading] = useState(true);

  // Use cached role hook
  const { role } = useUserRole(tenantId as string);

  const { data: credentials = [], isLoading: credLoading } = useCredentials(proid as string);
  const deleteCredentialMutation = useDeleteCredential();
  const [editOpen, setEditOpen] = useState(false);
  const [credOpen, setCredOpen] = useState(false);
  const [editingCred, setEditingCred] = useState<Credential | null>(null);
  const [permissionCred, setPermissionCred] = useState<Credential | null>(null);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [deleteCredModalOpen, setDeleteCredModalOpen] = useState(false);
  const [deleteCred, setDeleteCred] = useState<Credential | null>(null);
  const [deleteCredLoading, setDeleteCredLoading] = useState(false);
  const [assignUsers, setAssignUsers] = useState<User[]>([]);
  const [showAssignModal, setShowAssignModal] = useState(false);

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
  }, []);

  const handleDeleteProject = useCallback(async () => {
    if (!project) return;

    setDeleteLoading(true);

    try {
      const { error } = await supabase
        .from('projects')
        .delete()
        .eq('id', proid);

      if (error) throw error;

      toast.success('Project deleted successfully');
      router.push(`/dashboard/${tenantId}`);
    } catch (error) {
      console.error('Error deleting project:', error);
      toast.error(error instanceof Error ? error.message : 'Failed to delete project');
      setDeleteLoading(false);
    }
  }, [project, proid, router, tenantId]);

  // Memoized credential modal handlers
  const openDeleteCredModal = useCallback((cred: Credential) => {
    setDeleteCred(cred);
    setDeleteCredModalOpen(true);
  }, []);

  const handleDeleteCredConfirm = useCallback(async () => {
    if (!deleteCred) return;

    setDeleteCredLoading(true);

    try {
      await deleteCredentialMutation.mutateAsync({
        id: deleteCred.id,
        projectId: proid as string
      });
      setDeleteCred(null);
      setDeleteCredModalOpen(false);
      toast.success('Credential deleted successfully');
    } catch (error) {
      console.error('Error deleting credential:', error);
      toast.error(error instanceof Error ? error.message : 'Failed to delete credential');
      setDeleteCredLoading(false);
    }
  }, [deleteCred, proid, deleteCredentialMutation]);

  const isAdminOrSuperAdmin = useMemo(() => {
    return role === "admin" || role === "super_admin";
  }, [role]);

  const handleAssignUsers = useCallback((users: User[]) => {
    setAssignUsers(users);
    setShowAssignModal(true);
  }, []);

  // Real-time check for project deletion
  useEffect(() => {
    if (!proid) return;

    const channel = supabase
      .channel(`project-life-${proid}`)
      .on(
        'postgres_changes',
        {
          event: 'DELETE',
          schema: 'public',
          table: 'projects',
          filter: `id=eq.${proid}`
        },
        () => {
          if (user?.id && tenantId) {
            queryClient.setQueryData(
              ["tenants", tenantId, "projects", "for-user", user.id],
              (oldData: Project[] | undefined) => {
                return oldData ? oldData.filter(p => p.id !== proid) : [];
              }
            );
          }

          toast.error("This project has been deleted.");
          router.replace(`/dashboard/${tenantId}`);
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'projects',
          filter: `id=eq.${proid}`
        },
        (payload) => {
          setProject((prev) => {
            if (!prev) return payload.new as Project;
            return { ...prev, ...(payload.new as Project) };
          });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [proid, router, tenantId, user?.id, queryClient]);

  // Real-time check for user removal from tenant
  useEffect(() => {
    if (!user?.id || !tenantId) return;

    const channel = supabase
      .channel(`tenant-membership-${user.id}-${tenantId}`)
      .on(
        'postgres_changes',
        {
          event: 'DELETE',
          schema: 'public',
          table: 'tenant_members',
          filter: `tenant_id=eq.${tenantId}`
        },
        async () => {
          try {
            const { getMyTenants } = await import('@/actions/tenants');
            const myTenants = await getMyTenants();
            const stillMember = myTenants.some(t => t.id === tenantId);

            if (!stillMember) {
              toast.error("You have been removed from this tenant.");
              queryClient.invalidateQueries({ queryKey: ['myTenants'] });
              router.replace('/dashboard');
            }
          } catch (err) {
            console.error("Error checking membership:", err);
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [tenantId, user?.id, router, queryClient]);

  // Early returns
  if (loading || sessionLoading) return <ProjectDetailsLoader />;
  if (!project) return <p className="p-6">Project not found</p>;

  return (
    <div className="p-4 sm:p-6 space-y-4 sm:space-y-6">
      {/* Project Info */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
        <h1 className="text-xl sm:text-2xl font-bold break-words">{project.name} Dashboard</h1>
        {isAdminOrSuperAdmin && (
          <Button variant="destructive" onClick={openDeleteModal} className="!text-white w-full sm:w-auto whitespace-nowrap">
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
      <DeleteConfirmationModal
        open={deleteModalOpen}
        onOpenChange={setDeleteModalOpen}
        title="Delete Project"
        description="This will permanently delete the project and related resources like Deployments, Domains and Environment Variables."
        confirmText={project.name}
        validationString={project.name}
        onConfirm={handleDeleteProject}
        loading={deleteLoading}
      />

      {/* Delete Credential Modal */}
      {deleteCred && (
        <DeleteConfirmationModal
          open={deleteCredModalOpen}
          onOpenChange={(open) => {
            if (!open) setDeleteCred(null);
            setDeleteCredModalOpen(open);
          }}
          title="Delete Credential"
          description={
            <span>
              This will permanently delete the credential for <span className="font-medium">{deleteCred.service_name}</span>.
            </span>
          }
          confirmText={DELETE_CONFIRM_TEXT}
          validationString={DELETE_CONFIRM_TEXT}
          onConfirm={handleDeleteCredConfirm}
          loading={deleteCredLoading}
        />
      )}

      {/* Project Metadata */}
      <ProjectMetadata
        project={project}
        isAdminOrSuperAdmin={isAdminOrSuperAdmin}
        onEdit={() => setEditOpen(true)}
        onAssignUsers={handleAssignUsers}
      />

      {/* Credentials Section */}
      <div className="mt-4 sm:mt-6">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 mb-3">
          <h2 className="text-lg sm:text-xl font-semibold">Credentials</h2>
          {isAdminOrSuperAdmin && (
            <Button
              className="!text-white w-full sm:w-auto whitespace-nowrap"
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
        <ProjectPermissionModal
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
