"use client";

import { useEffect, useState, useCallback, useMemo } from "react";
import { useRouter } from "next/navigation";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { supabase } from "@/lib/supabase";
import type { User } from "@supabase/supabase-js";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import CreateProjectModal from "@/components/CreateProjectModal";
import { Project } from "@/types/types";
import { useSession } from '@/components/providers/session-provider';
import { ROLE_SUPER_ADMIN, ROLE_ADMIN, ROLE_USER } from "@/lib/helper/CheckUserIsSuperAdmin";

// Types
interface TenantMembership {
  role: string;
  tenant_id: string;
}

// Constants
const TENANT_POLL_INTERVAL = 15000; // 15 seconds

export default function Dashboard() {
  const { user, loading: sessionLoading } = useSession();
  const [projects, setProjects] = useState<Project[]>([]);
  const [isLoadingData, setIsLoadingData] = useState(true);
  const [tenantId, setTenantId] = useState<string | null>(null);
  const [userRole, setUserRole] = useState<string | null>(null);
  const [isProjectModalOpen, setIsProjectModalOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<Project | null>(null);
  const [userName, setUserName] = useState<string | null>(null);
  const router = useRouter();

  // Memoized helper functions
  const determineHighestRole = useCallback((tenantMemberships: TenantMembership[]): string => {
    if (!tenantMemberships || tenantMemberships.length === 0) {
      return ROLE_USER;
    }

    if (tenantMemberships.some((membership) => membership.role === ROLE_SUPER_ADMIN)) {
      return ROLE_SUPER_ADMIN;
    } else if (tenantMemberships.some((membership) => membership.role === ROLE_ADMIN)) {
      return ROLE_ADMIN;
    } else {
      return ROLE_USER;
    }
  }, []);

  const extractUserDisplayName = useCallback((user: User): string => {
    return user.user_metadata?.full_name || user.email || "Unknown User";
  }, []);

  const fetchTenantProjects = useCallback(async (tenantId: string) => {
    const { data: projectsData, error } = await supabase
      .from("projects")
      .select("*")
      .eq("tenant_id", tenantId);

    if (error) {
      console.error("Error loading projects", error);
      return [];
    }
    return projectsData || [];
  }, []);

  const loadUserDataAndRedirect = useCallback(async () => {
    try {
      if (!user && !sessionLoading) {
        router.push("/login");
        return;
      }

      if (!user) {
        return;
      }

      setUserName(extractUserDisplayName(user));
      const { data: tenantMemberships, error: tenantError } = await supabase
        .from("tenant_members")
        .select("role, tenant_id")
        .eq("user_id", user.id);

      if (tenantError) {
        console.error("Error loading tenant info", tenantError);
        setIsLoadingData(false);
        return;
      }

      const highestRole = determineHighestRole(tenantMemberships as TenantMembership[]);
      setUserRole(highestRole);

      const userTenantId = tenantMemberships && tenantMemberships.length > 0
        ? tenantMemberships[0].tenant_id
        : null;
      setTenantId(userTenantId);

      // If we know the tenant, redirect to the tenant-specific dashboard IMMEDIATELY
      if (userTenantId) {
        const currentPath = window.location.pathname;
        const targetPath = `/dashboard/${userTenantId}`;

        // If already on correct tenant page, just stop loading
        if (currentPath === targetPath) {
          setIsLoadingData(false);
          return;
        }
        // If on main dashboard, redirect immediately
        if (currentPath === '/dashboard') {
          window.location.href = targetPath;
          return;
        }
        return;
      }
      if (!userTenantId) {
        setProjects([]);
        setIsLoadingData(false);
        return;
      }
      const projectsData = await fetchTenantProjects(userTenantId);
      setProjects(projectsData);
      setIsLoadingData(false);
    } catch (error) {
      console.error("Error in loadUserDataAndRedirect:", error);
      setIsLoadingData(false);
    }
  }, [router, determineHighestRole, extractUserDisplayName, fetchTenantProjects, user, sessionLoading]);

  useEffect(() => {
    if (!sessionLoading) {
      loadUserDataAndRedirect();
    }
  }, [loadUserDataAndRedirect, sessionLoading]);

  // Real-time subscription for tenant assignments - user side
  useEffect(() => {
    let cleanup: (() => void) | null = null;

    const setupRealtimeSubscription = async () => {
      if (!user) return;

      const userId = user.id;

      let isCheckingRoleChanges = false; // Prevent multiple simultaneous checks

      // Debounced check to prevent excessive calls
      const debouncedRoleCheck = () => {
        if (isCheckingRoleChanges) return;
        isCheckingRoleChanges = true;
        loadUserDataAndRedirect().finally(() => {
          isCheckingRoleChanges = false;
        });
      };

      // Single real-time subscription for tenant membership changes
      const channel = supabase
        .channel(`user-tenant-assignments-${userId}`)
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'tenant_members',
            filter: `user_id=eq.${userId}`
          },
          () => {
            // Single check when any change is detected
            debouncedRoleCheck();
          }
        )
        .subscribe();

      // Minimal polling as backup
      const pollInterval = setInterval(() => {
        debouncedRoleCheck();
      }, TENANT_POLL_INTERVAL);

      cleanup = () => {
        try {
          supabase.removeChannel(channel);
          clearInterval(pollInterval);
        } catch (error) {
          console.error('Error cleaning up user tenant subscriptions:', error);
        }
      };
    };

    if (!sessionLoading) {
      setupRealtimeSubscription();
    }

    return () => {
      if (cleanup) cleanup();
    };
  }, [loadUserDataAndRedirect, user, sessionLoading]);

  // Memoized project handlers
  const handleProjectSaved = useCallback((project: Project) => {
    setProjects((previousProjects) => {
      const projectExists = previousProjects.find((p) => p.id === project.id);
      if (projectExists) {
        return previousProjects.map((p) => (p.id === project.id ? project : p));
      } else {
        return [...previousProjects, project];
      }
    });
    setIsProjectModalOpen(false);
    setEditingProject(null);
  }, []);

  const handleAddProjectClick = useCallback(() => {
    setEditingProject(null);
    setIsProjectModalOpen(true);
  }, []);

  const handleCloseProjectModal = useCallback(() => {
    setIsProjectModalOpen(false);
    setEditingProject(null);
  }, []);

  // Memoized computed values
  const isAdminOrSuperAdmin = useMemo(() => {
    return userRole === ROLE_ADMIN || userRole === ROLE_SUPER_ADMIN;
  }, [userRole]);

  const hasProjects = useMemo(() => {
    return projects.length > 0;
  }, [projects.length]);

  // Memoized components
  const FullscreenLoader = useMemo(() => (
    <div className="fixed inset-0 bg-white z-50 flex items-center justify-center">
      <div className="flex flex-col items-center space-y-4">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
        <div className="text-sm text-muted-foreground">Loading your dashboard...</div>
      </div>
    </div>
  ), []);

  const EmptyProjectsMessage = useMemo(() => (
    <p className="text-muted-foreground">No projects found</p>
  ), []);

  const UnassignedUserMessage = useMemo(() => (
    <div className="text-center py-12">
      <div className="max-w-md mx-auto">
        <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-6">
          <div className="flex items-center justify-center w-12 h-12 mx-auto mb-4 bg-yellow-100 rounded-full">
            <svg className="w-6 h-6 text-yellow-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L4.082 16.5c-.77.833.192 2.5 1.732 2.5z" />
            </svg>
          </div>
          <h3 className="text-lg font-medium text-yellow-800 mb-2">
            Account Pending Assignment
          </h3>
          <p className="text-yellow-700 mb-4">
            Your account has been created successfully, but you have not been assigned to any organization yet.
          </p>
          <p className="text-sm text-yellow-600">
            Please contact your administrator to assign you to an organization. Once assigned, you will be able to access projects and credentials.
          </p>
        </div>
      </div>
    </div>
  ), []);

  const ProjectsList = useMemo(() => (
    projects.map((project) => (
      <Card key={project.id} className="w-full">
        <CardHeader className="flex justify-between items-center">
          <CardTitle className="text-blue-600 underline">
            <Link href={`/dashboard/${tenantId}/project/${project.id}`}>
              {project.name}
            </Link>
          </CardTitle>
        </CardHeader>
      </Card>
    ))
  ), [projects, tenantId]);

  // Early return for loading state
  if (isLoadingData || sessionLoading) {
    if (!sessionLoading && !user) {
      return null;
    }
    return FullscreenLoader;
  }
  if (!user) {
    return null;
  }

  // Show unassigned state if user has no tenant
  if (!tenantId) {
    return (
      <div className="p-6 space-y-6">
        {/* Header */}
        <div className="flex justify-between items-center gap-4">
          <h1 className="text-2xl font-bold">My Dashboard</h1>
          <div className="flex items-center gap-4">
            <span className="text-sm text-gray-600">Name: {userName}</span>
          </div>
        </div>

        {/* Unassigned User State */}
        {UnassignedUserMessage}
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center gap-4">
        <h1 className="text-2xl font-bold">My Dashboard</h1>
        <div className="flex items-center gap-4">
          <span className="text-sm text-gray-600">Name: {userName}</span>

          {/* Only show Add Project button for admin and super_admin */}
          {isAdminOrSuperAdmin && (
            <Button onClick={handleAddProjectClick}>
              + Add Project
            </Button>
          )}
        </div>
      </div>

      {/* Create/Edit Project Modal */}
      {isAdminOrSuperAdmin && (
        <CreateProjectModal
          open={isProjectModalOpen}
          onClose={handleCloseProjectModal}
          project={editingProject}
          tenantId={tenantId}
          onSaved={handleProjectSaved}
        />
      )}

      {/* Projects List */}
      <div className="space-y-3">
        {hasProjects ? ProjectsList : EmptyProjectsMessage}
      </div>
    </div>
  );
}
