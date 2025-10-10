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
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [tenantId, setTenantId] = useState<string | null>(null);
  const [role, setRole] = useState<string | null>(null);
  const [projectModalOpen, setProjectModalOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<Project | null>(null);
  const [userName, setUserName] = useState<string | null>(null);
  const router = useRouter();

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
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        router.push("/login");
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

      // If we know the tenant, redirect to the tenant-specific dashboard
      if (userTenantId) {
        router.replace(`/dashboard/${userTenantId}`);
        return; // stop further loading of this generic page
      }

      if (!userTenantId) {
        setProjects([]);
        setLoading(false);
        return;
      }

      // Load projects for the tenant
      const projectsData = await loadProjects(userTenantId);
      setProjects(projectsData);
      setLoading(false);
    } catch (error) {
      console.error("Error in checkRoleAndLoad:", error);
      setLoading(false);
    }
  }, [router, determineUserRole, getUserDisplayName, loadProjects]);

  useEffect(() => {
    checkRoleAndLoad();
  }, [checkRoleAndLoad]);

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
    <p className="p-6">Loading...</p>
  ), []);

  const EmptyProjectsState = useMemo(() => (
    <p className="text-muted-foreground">No projects found</p>
  ), []);

  const ProjectsList = useMemo(() => (
    projects.map((p) => (
      <Card key={p.id} className="w-full">
        <CardHeader className="flex justify-between items-center">
          <CardTitle className="text-blue-600 underline">
            <Link href={`/dashboard/${tenantId}/projects/${p.id}`}>
              {p.name}
            </Link>
          </CardTitle>
        </CardHeader>
      </Card>
    ))
  ), [projects, tenantId]);

  // Early return for loading state
  if (loading) return LoadingState;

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
