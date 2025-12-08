"use client";

import { useEffect, useState, useCallback, useMemo } from "react";
import { useParams, useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import CreateProjectModal from "@/components/CreateProjectModal";
import CreateCredentialsModal from "@/components/CreateCredentialModal";
import GrantPermissionModal from "@/components/GrantPermissionModal";
import { toast } from "sonner";
import { Pencil, Trash2 } from "lucide-react";
import { Project, Credential, User } from "@/types/types";
import { getProjectDetails } from "@/actions/dashboard";
import { deleteCredential } from "@/actions/credentials";
import { useCredentials } from "@/hooks/useCredentials";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

import { Shield } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useProjectUsers } from "@/hooks/useProjectUsers";
import { useSession } from '@/components/providers/session-provider';
import { getCachedRole, setCachedRole } from '@/lib/roleCache';

// Constants
const DELETE_CONFIRM_TEXT = "delete my credential";
const PROJECT_DELETE_CONFIRM_TEXT = "delete my project";
const COPY_TIMEOUT = 100;

export default function ProjectDetails() {
  const { id, proid } = useParams();
  const router = useRouter();
  const { user, loading: sessionLoading } = useSession();

  const [project, setProject] = useState<Project | null>(null);
  const [loading, setLoading] = useState(true);
  const [role, setRole] = useState<string | null>(null);
  const { data: credentials = [], isLoading: credLoading } = useCredentials(proid as string);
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
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [copiedEmailId, setCopiedEmailId] = useState<string | null>(null);
  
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
      await deleteCredential(deleteCred.id, proid as string);
      closeDeleteCredModal();
      toast.success('Credential deleted successfully');
    } catch (error) {
      console.error('Error deleting credential:', error);
      toast.error(error instanceof Error ? error.message : 'Failed to delete credential');
      setDeleteCredLoading(false);
    }
  }, [deleteCred, deleteCredConfirmText, proid, closeDeleteCredModal]);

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

  const handleCopyEmail = useCallback((email: string, credId: string) => {
    navigator.clipboard.writeText(email);
    setCopiedEmailId(credId);
    setTimeout(() => setCopiedEmailId(null), COPY_TIMEOUT);
  }, []);

  const handleCopyPassword = useCallback((password: string, credId: string) => {
    navigator.clipboard.writeText(password);
    setCopiedId(credId);
    setTimeout(() => setCopiedId(null), COPY_TIMEOUT);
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
      <div className="mt-4 border p-3 rounded">
        <div className="flex justify-between items-center mb-2">
          <h2 className="font-semibold">Details</h2>
          {isAdminOrSuperAdmin && (
            <Button onClick={() => setEditOpen(true)}>Edit Project</Button>
          )}
        </div>
        <p>Project Name: {project.name}</p>
        <p>Client Name: {project.client_name}</p>
        <p>
          Start Date:{" "}
          {project.start_date
            ? new Date(project.start_date).toLocaleDateString()
            : "N/A"}
        </p>
      </div>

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

        {credLoading ? (
          <p>Loading credentials...</p>
        ) : credentials.length === 0 ? (
          <p className="text-gray-500">No credentials yet.</p>
        ) : (
          <Card>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="text-center">Service</TableHead>
                  <TableHead className="text-center">URL</TableHead>
                  <TableHead className="text-center">Email</TableHead>
                  <TableHead className="text-center">Password</TableHead>
                  {isAdminOrSuperAdmin && (
                    <>
                      <TableHead className="text-center">Actions</TableHead>
                      <TableHead className="text-center">Manage</TableHead>
                    </>
                  )}
                </TableRow>
              </TableHeader>
              <TableBody>
                {credentials.map((cred) => (
                  <TableRow key={cred.id}>
                    <TableCell className="text-center font-medium">
                      {cred.service_name}
                    </TableCell>

                    <TableCell className="max-w-[200px] text-center">
                      {cred.url ? (
                        <a
                          href={cred.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-blue-600 hover:underline block truncate"
                          title={cred.url}
                        >
                          {cred.url.length > 30 ? `${cred.url.substring(0, 30)}...` : cred.url}
                        </a>
                      ) : (
                        "-"
                      )}
                    </TableCell>

                    <TableCell
                      className="cursor-pointer text-gray-700 hover:text-black relative group text-center"
                      onClick={() => {
                        if (cred.email) {
                          handleCopyEmail(cred.email, cred.id);
                        }
                      }}
                      title={cred.email || undefined}
                    >
                      {cred.email || "-"}
                      {cred.email && (
                        <span className="absolute -top-8 left-1/2 transform -translate-x-1/2 text-xs bg-white text-black px-2 py-1 rounded-md shadow-lg opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none whitespace-nowrap z-10 border">
                          Copy
                        </span>
                      )}
                      {copiedEmailId === cred.id && (
                        <span className="absolute -top-8 left-1/2 transform -translate-x-1/2 text-xs bg-white text-black px-2 py-1 rounded-md shadow-lg z-10 border">
                          Copied!
                        </span>
                      )}
                    </TableCell>

                    <TableCell
                      className="cursor-pointer text-gray-700 hover:text-black relative group text-center"
                      onClick={() => {
                        if (cred.password) {
                          handleCopyPassword(cred.password, cred.id);
                        }
                      }}
                    >
                      {cred.password || "-"}
                      {cred.password && (
                        <span className="absolute -top-8 left-1/2 transform -translate-x-1/2 text-xs bg-white text-black px-2 py-1 rounded-md shadow-lg opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none whitespace-nowrap z-10 border">
                          Copy
                        </span>
                      )}
                      {copiedId === cred.id && (
                        <span className="absolute -top-8 left-1/2 transform -translate-x-1/2 text-xs bg-white text-black px-2 py-1 rounded-md shadow-lg z-10 border">
                          Copied!
                        </span>
                      )}
                    </TableCell>

                    {isAdminOrSuperAdmin && (
                      <TableCell className="text-center">
                        <div className="flex justify-center gap-3">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setEditingCred(cred);
                              setCredOpen(true);
                            }}
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button
                            size="sm"
                            variant="destructive"
                            onClick={() => openDeleteCredModal(cred)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </TableCell>
                    )}

                    {isAdminOrSuperAdmin && (
                      <TableCell className="text-center">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setPermissionCred(cred)}
                        >
                          <Shield className="w-4 h-4 mr-1" />
                          Manage
                        </Button>
                      </TableCell>
                    )}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        )}
      </div>

      <CreateCredentialsModal
        open={credOpen}
        credential={editingCred}
        projectId={typeof proid === "string" ? proid : ""} // pass proid
        onClose={() => setCredOpen(false)}
        onSaved={() => {}}
      />

      {permissionCred && (
        <PermissionModal
          credential={permissionCred}
          onClose={() => setPermissionCred(null)}
        />
      )}
    </div>
  );
}

function PermissionModal({
  credential,
  onClose,
}: {
  credential: Credential;
  onClose: () => void;
}) {

  const { users } = useProjectUsers(credential.project_id);


  const [refreshKey, setRefreshKey] = useState(0);

  const handleGrant = useCallback(() => {
    setRefreshKey(prev => prev + 1);
  }, []);


  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center">
      <Card className="pt-2 px-6 pb-6 w-[500px] max-h-[60vh] overflow-y-auto">
        <div className="mt-0">
          <GrantPermissionModal
            key={`${credential.id}-${refreshKey}`}
            credentialId={credential.id}
            credential={credential}
            users={users as User[]}
            onGrant={handleGrant}
            onCancel={onClose}
          />
        </div>

        <div className="mt-6 flex justify-end">
          <Button variant="outline" onClick={onClose}>
            Close
          </Button>
        </div>
      </Card>
    </div>
  );
}