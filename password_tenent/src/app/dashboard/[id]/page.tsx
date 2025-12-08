"use client";

import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Project, Credential, Tenant, User } from "@/types/types";
import CreateCredentialsModal from "@/components/CreateCredentialModal";
import CreateProjectModal from "@/components/CreateProjectModal";
import { getDashboardData, getProjectDetails } from "@/actions/dashboard";
import { toast } from "sonner";
import ProjectGrantPermissionModal from "@/components/ProjectGrantPermissionModal";
import { getProjectUsers } from "@/actions/users";
import { supabase } from "@/lib/supabase";
import { useTenantProjectsForUser } from "@/hooks/useProjectPermissions";
import { useSession } from '@/components/providers/session-provider';
import { getCachedRole, setCachedRole } from '@/lib/roleCache';

export default function DashboardItemPage() {
  const { id } = useParams();
  const router = useRouter();
  const { user, loading: sessionLoading } = useSession(); // Use SessionProvider hook

  const [item, setItem] = useState<Tenant | Project | null>(null);
  const [type, setType] = useState<"tenant" | "project" | null>(null);
  const [loading, setLoading] = useState(true);
  const [roleLoading, setRoleLoading] = useState(true);

  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  const [credentials, setCredentials] = useState<Credential[]>([]);
  const [showCredentialModal, setShowCredentialModal] = useState(false);
  const [projects, setProjects] = useState<Project[]>([]);
  const [showProjectModal, setShowProjectModal] = useState(false);
  const [assignUsers, setAssignUsers] = useState<User[]>([]);
  const [assignProjectId, setAssignProjectId] = useState<string | null>(null);
  const [showAssignModal, setShowAssignModal] = useState(false);
  const [userRole, setUserRole] = useState<string | null>(null);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [tenantId, setTenantId] = useState<string | null>(null);
  
  const FullscreenLoader = () => (
    <div className="p-6 space-y-6 animate-pulse">
      <div className="h-8 bg-gray-200 rounded w-48"></div>
      <div className="h-6 bg-gray-200 rounded w-32"></div>
      <div className="space-y-3">
        <div className="h-32 bg-gray-200 rounded"></div>
        <div className="h-32 bg-gray-200 rounded"></div>
        <div className="h-32 bg-gray-200 rounded"></div>
      </div>
    </div>
  );

  // Use TanStack Query hook for user projects (only for regular users)
  const { data: userProjects, isLoading: userProjectsLoading } = useTenantProjectsForUser(
    tenantId || '',
    currentUserId || ''
  );

  const formatDate = (value?: string | null) => {
    if (!value) return "";
    const d = new Date(value);
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const yyyy = d.getFullYear();
    return `${dd}/${mm}/${yyyy}`;
  };

  // Load data based on the current route
  useEffect(() => {
    async function loadData() {
      if (!user) {
        return;
      }

      try {
        setLoading(true);
        
        // First try to load as tenant
        const tenantData = await getDashboardData(id as string);
        if (tenantData && !('error' in tenantData)) {
          setItem(tenantData.tenant);
          setType("tenant");
          setTenantId(tenantData.tenant.id);
          // Don't set projects yet - wait for role determination

          // Determine current user's role for this tenant (parallelized)
          try {
            setCurrentUserId(user.id);
            setUserEmail(user.email ?? null);
            if (user.id) {
              // Check cache first
              let role = getCachedRole(user.id);
              
              if (!role) {
                const [{ data: tms }, { data: globalSA }] = await Promise.all([
                  supabase
                    .from('tenant_members')
                    .select('role, tenant_id, user_id')
                    .eq('tenant_id', tenantData.tenant.id)
                    .eq('user_id', user.id),
                  supabase
                    .from('tenant_members')
                    .select('role')
                    .eq('user_id', user.id)
                    .eq('role', 'super_admin')
                ]);
                
                role = tms && tms[0]?.role ? String(tms[0].role) : null;
                if (!role && globalSA && globalSA.length > 0) {
                  role = 'super_admin';
                }
                
                if (role) setCachedRole(user.id, role);
              }

              setUserRole(role);

              // For admin/super_admin, set projects immediately
              // For regular users, projects will be loaded via the TanStack Query hook
              if (role === 'admin' || role === 'super_admin') {
                setProjects(tenantData.projects || []);
              }
              
              setRoleLoading(false);
            }
          } catch {
            setUserRole(null);
            setRoleLoading(false);
          }
          return;
        }
        
        // If not a tenant, try to load as project
        const projectData = await getProjectDetails(id as string);
        if (projectData && !('error' in projectData)) {
          setItem(projectData.project);
          setType("project");
          setSelectedProjectId(projectData.project.id);
          setCredentials(projectData.credentials || []);
          return;
        }
        
        // If we get here, neither tenant nor project was found
        toast.error('Item not found');
        router.push('/dashboard');
        
      } catch (error) {
        console.error('Error loading data:', error);
        toast.error('Failed to load data');
      } finally {
        setLoading(false);
      }
    }
    
    // Only load when user is defined and not loading
    if (!sessionLoading && user) {
      loadData();
    }
  }, [id, router, user, sessionLoading]);

  // Redirect to login if user logs out
  useEffect(() => {
    if (!sessionLoading && !user) {
      router.push('/login');
    }
  }, [user, sessionLoading, router]);

  // Update projects when userProjects data changes (for regular users)
  useEffect(() => {
    if (userRole === 'user' && userProjects && !userProjectsLoading) {
      setProjects(userProjects);
      setRoleLoading(false);
    }
  }, [userProjects, userProjectsLoading, userRole]);

  // Single real-time subscription to detect when user gets removed from this tenant
  useEffect(() => {
    if (!user?.id || !tenantId) return;
    const currentUserId = user.id;

    let isChecking = false; 
    // Check if user still has access to this tenant (with debouncing)
    const checkTenantAccess = async () => {
      if (isChecking) return; // Prevent multiple simultaneous calls
      isChecking = true;

      try {
        // First check if user is still authenticated
        const { data: { user }, error: authError } = await supabase.auth.getUser();
        
        if (authError || !user) {
          // User is not authenticated (cookies cleared, session expired, etc.)
          router.replace('/login');
          return;
        }

        // Check if user is super admin first
        const { data: superAdminCheck } = await supabase
          .from('tenant_members')
          .select('role')
          .eq('user_id', currentUserId)
          .eq('role', 'super_admin');

        // If user is super admin, they have access to all tenants
        if (superAdminCheck && superAdminCheck.length > 0) {
          return; // Super admin has access, no need to check further
        }

        const { data: membership } = await supabase
          .from('tenant_members')
          .select('role, tenant_id')
          .eq('user_id', currentUserId)
          .eq('tenant_id', tenantId);

        // If user no longer has access to this tenant, redirect to main dashboard
        if (!membership || membership.length === 0) {
          toast.error('You have been removed from this organization');
          router.replace('/dashboard');
        }
      } catch (error) {
        console.error('Error checking tenant access:', error);
      } finally {
        isChecking = false;
      }
    };

    // Single real-time subscription for tenant membership changes
    const channel = supabase
      .channel(`tenant-access-${currentUserId}-${tenantId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'tenant_members',
          filter: `user_id=eq.${currentUserId}`
        },
        () => {
          checkTenantAccess();
        }
      )
      .subscribe();

    // Minimal polling as backup (every 5 minutes)
    const pollInterval = setInterval(() => {
      checkTenantAccess();
    }, 5 * 60 * 1000); // 5 minutes

    return () => {
      supabase.removeChannel(channel);
      clearInterval(pollInterval);
    };
  }, [user?.id, tenantId, router]);

  const handleCreateProject = async (projectData: Project) => {
    setProjects((prev) => [...prev, projectData]);
  };

  if (!sessionLoading && !user) {
    return null;
  }

  if (loading || roleLoading || sessionLoading) return <FullscreenLoader />;
  if (!item) return <p className="p-6">Not found</p>;

  return (
    <div className="p-6 space-y-6">
      <h1 className="text-2xl font-bold">
        {type === "tenant" ? "Tenant" : "Project"} Details
      </h1>

      {userRole && userEmail && (
        <div className="text-right">
          <p className="font-medium text-gray-700">
            {userRole.toUpperCase()} • {userEmail}
          </p>
        </div>
      )}

      {/* Main details */}
      <div className="space-y-2">
        <p>
          <span className="font-semibold">Name:</span> {item.name}
        </p>
      </div>

      {/* Projects under tenant */}
      {type === "tenant" && (
        <div className="space-y-3">
          <div className="flex justify-between items-center">
            <h2 className="text-xl font-semibold">Projects</h2>
            {(userRole === "admin" || userRole === "super_admin") && (
              <Button onClick={() => setShowProjectModal(true)}>+ Add Project</Button>
            )}
          </div>

          <div className="space-y-3">
            {/* Show loading state while determining user permissions */}
            {roleLoading ? (
              <p className="text-gray-500">Loading projects...</p>
            ) : projects.length === 0 ? (
              <p className="text-gray-500">
                {userRole === 'user' ? 'No projects assigned to you.' : 'No projects found.'}
              </p>
            ) : (
              projects.map((p: Project) => (
                <div key={p.id} className="space-y-2">
                  <Card
                    className="w-full bg-gray-50 cursor-pointer hover:shadow-md transition"
                    onClick={() => router.push(`/dashboard/${item.id}/project/${p.id}`)}
                  >
                    <CardHeader className="flex justify-between items-center">
                      <CardTitle className="text-blue-600">{p.name}</CardTitle>
                      <div className="flex items-center gap-2">
                        {(userRole === "admin" || userRole === "super_admin") && (
                          <Button
                            variant="outline"
                            onClick={async (e) => {
                              e.stopPropagation();
                              try {
                                const users: User[] = await getProjectUsers(p.id);
                                setAssignUsers(users);
                                setAssignProjectId(p.id);
                                setShowAssignModal(true);
                              } catch {
                                toast.error("Failed to load users for assignment");
                              }
                            }}
                          >
                            Assign
                          </Button>
                        )}
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-1">
                      {p.client_name && (
                        <p>
                          <span className="font-semibold">Client Name:</span> {p.client_name}
                        </p>
                      )}
                      {p.start_date && (
                        <p>
                          <span className="font-semibold">Start Date:</span> {formatDate(p.start_date)}
                        </p>
                      )}
                    </CardContent>
                  </Card>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Credentials for selected project */}
      {selectedProjectId && (
        <div className="mt-6 space-y-3">
          <h2 className="text-xl font-semibold">Credentials</h2>
          {credentials.length === 0 ? (
            <p className="text-gray-500">
              No credentials found for this project.
            </p>
          ) : (
            <div className="space-y-2">
              {credentials.map((cred) => (
                <Card key={cred.id} className="bg-white">
                  <CardHeader>
                    <CardTitle>{cred.service_name}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    {cred.email && <p>Email: {cred.email}</p>}
                    {cred.url && <p>URL: {cred.url}</p>}
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
          <Button onClick={() => setShowCredentialModal(true)}>
            Add Credential
          </Button>
        </div>
      )}

      {/* ✅ Add Project Modal */}
      {type === "tenant" && (
        <CreateProjectModal
          open={showProjectModal}
          onClose={() => setShowProjectModal(false)}
          project={null}
          tenantId={id as string}
          onSaved={handleCreateProject}
        />
      )}

      {/* Assign Project Modal (separate dialog, like credential grant) */}
      {showAssignModal && assignProjectId && (
        <ProjectGrantPermissionModal
          projectId={assignProjectId}
          users={assignUsers}
          open={showAssignModal}
          fixedRole={"view"}
          onClose={() => setShowAssignModal(false)}
        />
      )}

      {/* Add Credential Modal */}
      {selectedProjectId && (
        <CreateCredentialsModal
          open={showCredentialModal}
          credential={null}
          projectId={selectedProjectId}
          onClose={() => setShowCredentialModal(false)}
          onSaved={(newCredential) =>
            setCredentials((prev) => [newCredential, ...prev])
          }
        />
      )}
    </div>
  );
}
