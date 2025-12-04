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

// Types
interface TenantMember {
  role: string;
  tenant_id: string;
}

// Constants
const USER_ROLES = {
  SUPER_ADMIN: 'super_admin',
  ADMIN: 'admin',
  USER: 'user'
} as const;

type UserRole = typeof USER_ROLES[keyof typeof USER_ROLES];

export default function Dashboard() {
  const { user, loading: sessionLoading } = useSession();
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [tenantId, setTenantId] = useState<string | null>(null);
  const [role, setRole] = useState<string | null>(null);
  const [projectModalOpen, setProjectModalOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<Project | null>(null);
  const [userName, setUserName] = useState<string | null>(null);
  const router = useRouter();
  
  const FullscreenLoader = useCallback(() => (
    <div className="fixed inset-0 bg-white z-50 flex items-center justify-center">
      <div className="flex flex-col items-center space-y-4">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
        <div className="text-sm text-muted-foreground">Loading your dashboard...</div>
      </div>
    </div>
  ), []);

  // Memoized helper functions
  const determineUserRole = useCallback((tenantMembers: TenantMember[]): UserRole => {
    if (!tenantMembers || tenantMembers.length === 0) {
      return USER_ROLES.USER;
    }

    if (tenantMembers.some((m) => m.role === USER_ROLES.SUPER_ADMIN)) {
      return USER_ROLES.SUPER_ADMIN;
    } else if (tenantMembers.some((m) => m.role === USER_ROLES.ADMIN)) {
      return USER_ROLES.ADMIN;
    } else {
      return USER_ROLES.USER;
    }
  }, []);

  const getUserDisplayName = useCallback((user: User): string => {
    return user.user_metadata?.full_name || user.email || "Unknown User";
  }, []);

  const loadProjects = useCallback(async (tenantId: string) => {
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

  const checkRoleAndLoad = useCallback(async () => {
    try {
      if (!user && !sessionLoading) {
        router.push("/login");
        return;
      }
      
      if (!user) {
        return; 
      }
      
      setUserName(getUserDisplayName(user));
      const { data: tenantMembers, error: tenantError } = await supabase
        .from("tenant_members")
        .select("role, tenant_id")
        .eq("user_id", user.id);

      if (tenantError) {
        console.error("Error loading tenant info", tenantError);
        setLoading(false);
        return;
      }

      const userRole = determineUserRole(tenantMembers as TenantMember[]);
      setRole(userRole);

      const userTenantId = tenantMembers && tenantMembers.length > 0
        ? tenantMembers[0].tenant_id
        : null;
      setTenantId(userTenantId);

      // If we know the tenant, redirect to the tenant-specific dashboard IMMEDIATELY
      if (userTenantId) {
        const currentPath = window.location.pathname;
        const targetPath = `/dashboard/${userTenantId}`;

        // If already on correct tenant page, just stop loading
        if (currentPath === targetPath) {
          setLoading(false);
          return;
        }
        // If on main dashboard, redirect immediately
        if (currentPath === '/dashboard') {
          window.location.href = targetPath;
          return;
        }
        return; // stop further loading of this generic page
      }
      if (!userTenantId) {
        setProjects([]);
        setLoading(false);
        return;
      }
      const projectsData = await loadProjects(userTenantId);
      setProjects(projectsData);
      setLoading(false);
    } catch (error) {
      console.error("Error in checkRoleAndLoad:", error);
      setLoading(false);
    }
  }, [router, determineUserRole, getUserDisplayName, loadProjects, user]);

  useEffect(() => {
    if (!sessionLoading) {
      checkRoleAndLoad();
    }
  }, [checkRoleAndLoad, sessionLoading]);

  // Real-time subscription for tenant assignments - user side
  useEffect(() => {
    let cleanup: (() => void) | null = null;

    const setupRealtimeSubscription = async () => {
      if (!user) return;

      const userId = user.id;
      
      let isChecking = false; // Prevent multiple simultaneous checks

      // Debounced checkRoleAndLoad to prevent excessive calls
      const debouncedCheck = () => {
        if (isChecking) return;
        isChecking = true;
        checkRoleAndLoad().finally(() => {
          isChecking = false;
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
          (payload) => {
            // Single check when any change is detected
            debouncedCheck();
          }
        )
        .subscribe();

      // Minimal polling as backup (every 2 minutes)
      const pollInterval = setInterval(() => {
        debouncedCheck();
      }, 15000); // Reduced from 3s to 2 minutes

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
  }, [checkRoleAndLoad, user, sessionLoading]);

  // Memoized project handlers
  const handleSaved = useCallback((project: Project) => {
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
  }, []);

  const handleAddProject = useCallback(() => {
    setEditingProject(null);
    setProjectModalOpen(true);
  }, []);

  const handleCloseModal = useCallback(() => {
    setProjectModalOpen(false);
    setEditingProject(null);
  }, []);

  // Memoized computed values
  const isAdminOrSuperAdmin = useMemo(() => {
    return role === USER_ROLES.ADMIN || role === USER_ROLES.SUPER_ADMIN;
  }, [role]);

  const hasProjects = useMemo(() => {
    return projects.length > 0;
  }, [projects.length]);

  // Memoized components
  const LoadingState = useMemo(() => (
    <div className="fixed inset-0 bg-white z-50 flex items-center justify-center">
      <div className="flex flex-col items-center space-y-4">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
        <div className="text-sm text-muted-foreground">Loading your dashboard...</div>
      </div>
    </div>
  ), []);

  const EmptyProjectsState = useMemo(() => (
    <p className="text-muted-foreground">No projects found</p>
  ), []);

  const UnassignedUserState = useMemo(() => (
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
    projects.map((p) => (
      <Card key={p.id} className="w-full">
        <CardHeader className="flex justify-between items-center">
          <CardTitle className="text-blue-600 underline">
            <Link href={`/dashboard/${tenantId}/project/${p.id}`}>
              {p.name}
            </Link>
          </CardTitle>
        </CardHeader>
      </Card>
    ))
  ), [projects, tenantId]);

  // Early return for loading state
  if (loading || sessionLoading) {
    if (!sessionLoading && !user) {
      return null;
    }
    return <FullscreenLoader />;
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
        {UnassignedUserState}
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
            <Button onClick={handleAddProject}>
              + Add Project
            </Button>
          )}
        </div>
      </div>

      {/* Create/Edit Project Modal */}
      {isAdminOrSuperAdmin && (
        <CreateProjectModal
          open={projectModalOpen}
          onClose={handleCloseModal}
          project={editingProject}
          tenantId={tenantId}
          onSaved={handleSaved}
        />
      )}

      {/* Projects List */}
      <div className="space-y-3">
        {hasProjects ? ProjectsList : EmptyProjectsState}
      </div>
    </div>
  );
}
