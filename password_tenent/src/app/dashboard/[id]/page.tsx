"use client";

import { useParams, useRouter } from "next/navigation";
import { useEffect, useState, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Project, Credential, Tenant } from "@/types/types";
import CreateCredentialsModal from "@/components/CreateCredentialModal";
import CreateProjectModal from "@/components/CreateProjectModal";
import { getDashboardData, getProjectDetails } from "@/actions/dashboard";
import { toast } from "sonner";
import { supabase } from "@/lib/supabase";
import { useTenantProjectsForUser } from "@/hooks/useProjectPermissions";
import { useSession } from '@/components/providers/session-provider';
import { checkTenantMembership, checkUserIsSuperAdmin, fetchUserRole, ROLE_ADMIN, ROLE_SUPER_ADMIN, ROLE_USER } from "@/lib/helper/CheckUserIsSuperAdmin";

export default function DashboardItemPage() {
  const { id } = useParams();
  const router = useRouter();
  const { user, loading: sessionLoading } = useSession();

  const [dashboardItem, setDashboardItem] = useState<Tenant | Project | null>(null);
  const [dashboardItemType, setDashboardItemType] = useState<"tenant" | "project" | null>(null);
  const [isLoadingData, setIsLoadingData] = useState(true);
  const [isLoadingRole, setIsLoadingRole] = useState(true);
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  const [credentials, setCredentials] = useState<Credential[]>([]);
  const [showCredentialModal, setShowCredentialModal] = useState(false);
  const [projects, setProjects] = useState<Project[]>([]);
  const [showProjectModal, setShowProjectModal] = useState(false);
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

  // Helper function to load tenant data
  async function loadTenantData(itemId: string, userId: string, userEmail: string) {
    const tenantData = await getDashboardData(itemId);

    if (tenantData && !('error' in tenantData)) {
      setDashboardItem(tenantData.tenant);
      setDashboardItemType("tenant");
      setTenantId(tenantData.tenant.id);
      setCurrentUserId(userId);
      setUserEmail(userEmail);

      try {
        const role = await fetchUserRole(userId, tenantData.tenant.id);
        setUserRole(role);

        // For admin/super_admin, set projects immediately
        // For regular users, projects will be loaded via the TanStack Query hook
        if (role === ROLE_ADMIN || role === ROLE_SUPER_ADMIN) {
          setProjects(tenantData.projects || []);
        }

        setIsLoadingRole(false);
      } catch {
        setUserRole(null);
        setIsLoadingRole(false);
      }

      return true;
    }

    return false;
  }

  // Helper function to load project data
  async function loadProjectData(itemId: string) {
    const projectData = await getProjectDetails(itemId);

    if (projectData && !('error' in projectData)) {
      setDashboardItem(projectData.project);
      setDashboardItemType("project");
      setSelectedProjectId(projectData.project.id);
      setCredentials(projectData.credentials || []);
      return true;
    }

    return false;
  }

  const loadedIdRef = useRef<string | null>(null);
  const isLoadingRef = useRef<boolean>(false); // Track if a load is in progress

  // Load data based on the current route
  useEffect(() => {
    async function loadData() {
      if (!user) {
        return;
      }

      // Prevent duplicate calls if already loading
      if (isLoadingRef.current) {
        console.log('[Dashboard] Load already in progress, skipping');
        return;
      }

      try {
        isLoadingRef.current = true;
        setIsLoadingData(true);

        console.log('[Dashboard] Loading data for tenant:', id);

        // First try to load as tenant
        const tenantLoaded = await loadTenantData(id as string, user.id, user.email ?? '');
        if (tenantLoaded) {
          console.log('[Dashboard] Tenant data loaded successfully');
          return;
        }

        // If not a tenant, try to load as project
        const projectLoaded = await loadProjectData(id as string);
        if (projectLoaded) {
          console.log('[Dashboard] Project data loaded successfully');
          return;
        }

        // If we get here, neither tenant nor project was found
        toast.error('Item not found');
        router.push('/dashboard');

      } catch (error) {
        console.error('Error loading data:', error);
        toast.error('Failed to load data');
      } finally {
        setIsLoadingData(false);
        isLoadingRef.current = false;
      }
    }

    // Only load when user is defined and not loading
    if (!sessionLoading && user && loadedIdRef.current !== id) {
      loadedIdRef.current = id as string;
      loadData();
    }
  }, [id, router, user?.id, sessionLoading]);

  // Redirect to login if user logs out
  useEffect(() => {
    if (!sessionLoading && !user) {
      router.push('/login');
    }
  }, [user, sessionLoading, router]);

  // Update projects when userProjects data changes (for regular users)
  useEffect(() => {
    if (userRole === ROLE_USER && userProjects && !userProjectsLoading) {
      setProjects(userProjects);
      setIsLoadingRole(false);
    }
  }, [userProjects, userProjectsLoading, userRole]);

  // Single real-time subscription to detect when user gets removed from this tenant
  useEffect(() => {
    if (!user?.id || !tenantId) return;
    const authenticatedUserId = user.id;

    const isCheckingRef = { current: false }; // Use ref-like object to prevent multiple simultaneous calls

    // Check if user still has access to this tenant (with debouncing)
    const verifyTenantAccess = async () => {
      if (isCheckingRef.current) return; // Prevent multiple simultaneous calls
      isCheckingRef.current = true;

      try {
        // First check if user is still authenticated
        const { data: { user }, error: authError } = await supabase.auth.getUser();

        if (authError || !user) {
          // User is not authenticated (cookies cleared, session expired, etc.)
          router.replace('/login');
          return;
        }

        // Check if user is super admin first
        const isSuperAdmin = await checkUserIsSuperAdmin(authenticatedUserId);

        // If user is super admin, they have access to all tenants
        if (isSuperAdmin) {
          return; // Super admin has access, no need to check further
        }

        const membership = await checkTenantMembership(authenticatedUserId, tenantId);

        // If user no longer has access to this tenant, redirect to main dashboard
        if (!membership) {
          toast.error('You have been removed from this organization');
          router.replace('/dashboard');
        }
      } catch (error) {
        console.error('Error checking tenant access:', error);
      } finally {
        isCheckingRef.current = false;
      }
    };

    // Single real-time subscription for tenant membership changes
    const channel = supabase
      .channel(`tenant-access-${authenticatedUserId}-${tenantId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'tenant_members',
          filter: `user_id=eq.${authenticatedUserId}`
        },
        () => {
          verifyTenantAccess();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user?.id, tenantId, router]);

  const handleCreateProject = async (projectData: Project) => {
    setProjects((prev) => [...prev, projectData]);
  };

  if (!sessionLoading && !user) {
    return null;
  }

  if (isLoadingData || isLoadingRole || sessionLoading) return <FullscreenLoader />;
  if (!dashboardItem) return <p className="p-6">Not found</p>;

  return (
    <div className="p-6 space-y-6">
      <h1 className="text-2xl font-bold">
        {dashboardItemType === "tenant" ? "Tenant" : "Project"} Details
      </h1>

      {userRole && userEmail && (
        <div className="flex justify-between items-center">
          <div className="flex items-center gap-2">
            <div className="text-2xl text-gray-700">Name : {dashboardItem.name}</div>
          </div>
          <div className=" text-lg text-gray-700">
            {userRole.toUpperCase()} • {userEmail}
          </div>
        </div>
      )}

      {/* Projects under tenant */}
      {dashboardItemType === "tenant" && (
        <div className="space-y-3">
          <div className="flex justify-between items-center">
            <h2 className="text-xl font-semibold">Projects</h2>
            {(userRole === ROLE_ADMIN || userRole === ROLE_SUPER_ADMIN) && (
              <Button onClick={() => setShowProjectModal(true)}>+ Add Project</Button>
            )}
          </div>

          <div className="space-y-3">
            {/* Show loading state while determining user permissions */}
            {isLoadingRole ? (
              <p className="text-gray-500">Loading projects...</p>
            ) : projects.length === 0 ? (
              <p className="text-gray-500">
                {userRole === ROLE_USER ? 'No projects assigned to you.' : 'No projects found.'}
              </p>
            ) : (
              projects.map((p: Project) => (
                <div key={p.id} className="space-y-2">
                  <Card
                    className="w-full bg-gray-50 cursor-pointer hover:shadow-md transition"
                    onClick={() => router.push(`/dashboard/${dashboardItem.id}/project/${p.id}`)}
                  >
                    <CardHeader className="flex justify-between items-center">
                      <CardTitle className="text-blue-500">{p.name}</CardTitle>
                      <div className="flex items-center gap-2">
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
      {dashboardItemType === "tenant" && (
        <CreateProjectModal
          open={showProjectModal}
          onClose={() => setShowProjectModal(false)}
          project={null}
          tenantId={id as string}
          onSaved={handleCreateProject}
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
