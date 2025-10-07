"use client"

import { useEffect } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  getProjectPermissions,
  upsertProjectPermission,
  revokeProjectPermission,
  getProjectsForUserInTenant,
} from "@/actions/projectPermissions";
import { supabase } from "@/lib/supabase";
import type { ProjectPermissionRecord, Project } from "@/types/types";

export function useProjectPermissions(projectId: string) {
  const queryClient = useQueryClient();

  // Set up real-time subscription for project permissions
  useEffect(() => {
    if (!projectId) return;

    const channel = supabase
      .channel(`project-permissions-${projectId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'project_permissions',
          filter: `project_id=eq.${projectId}`
        },
        (payload) => {
          console.log('Real-time project permissions update:', payload);
          // Invalidate and refetch the project permissions
          queryClient.invalidateQueries({
            queryKey: ["project-permissions", projectId],
          });
        }
      )
      .subscribe((status) => {
        console.log('Project permissions subscription status:', status);
      });

    return () => {
      try {
        supabase.removeChannel(channel);
      } catch (error) {
        console.error('Error removing project permissions channel:', error);
      }
    };
  }, [projectId, queryClient]);

  return useQuery<ProjectPermissionRecord[]>({
    queryKey: ["project-permissions", projectId],
    queryFn: () => getProjectPermissions(projectId),
    enabled: !!projectId,
  });
}

export function useUpsertProjectPermission() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: upsertProjectPermission,
    onSuccess: (data) => {
      // Invalidate multiple related queries immediately
      queryClient.invalidateQueries({
        queryKey: ["project-permissions", data.project_id],
      });
      
      // Also invalidate user's project list
      queryClient.invalidateQueries({
        queryKey: ["tenants"],
      });
      
      // Force refetch immediately
      queryClient.refetchQueries({
        queryKey: ["project-permissions", data.project_id],
      });
    },
  });
}

export function useRevokeProjectPermission() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ projectId, userId }: { projectId: string; userId: string }) =>
      revokeProjectPermission(projectId, userId),
    onSuccess: (_, { projectId }) => {
      // Invalidate multiple related queries immediately
      queryClient.invalidateQueries({
        queryKey: ["project-permissions", projectId],
      });
      
      // Also invalidate user's project list
      queryClient.invalidateQueries({
        queryKey: ["tenants"],
      });
      
      // Force refetch immediately
      queryClient.refetchQueries({
        queryKey: ["project-permissions", projectId],
      });
    },
  });
}

export function useTenantProjectsForUser(tenantId: string, userId: string) {
  const queryClient = useQueryClient();

  // Set up real-time subscription for user's project access changes
  useEffect(() => {
    if (!tenantId || !userId) return;

    const channel = supabase
      .channel(`user-projects-${tenantId}-${userId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'project_permissions',
          filter: `user_id=eq.${userId}`
        },
        (payload) => {
          console.log('Real-time user project permissions update:', payload);
          // Invalidate and refetch the user's projects
          queryClient.invalidateQueries({
            queryKey: ["tenants", tenantId, "projects", "for-user", userId],
          });
        }
      )
      .subscribe((status) => {
        console.log('User project permissions subscription status:', status);
      });

    return () => {
      try {
        supabase.removeChannel(channel);
      } catch (error) {
        console.error('Error removing user project permissions channel:', error);
      }
    };
  }, [tenantId, userId, queryClient]);

  return useQuery<Project[]>({
    queryKey: ["tenants", tenantId, "projects", "for-user", userId],
    queryFn: () => getProjectsForUserInTenant(tenantId, userId),
    enabled: !!tenantId && !!userId,
  });
}
