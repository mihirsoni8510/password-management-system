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
          // Force immediate refetch
          queryClient.refetchQueries({
            queryKey: ["project-permissions", projectId],
          });
          
          // Also invalidate broader queries
          queryClient.invalidateQueries({
            queryKey: ["tenants"],
          });
        }
      )
      .subscribe();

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
    onMutate: async (variables) => {
      // Cancel any outgoing refetches
      await queryClient.cancelQueries({ queryKey: ["project-permissions", variables.project_id] });

      // Snapshot the previous value
      const previousPermissions = queryClient.getQueryData<ProjectPermissionRecord[]>(["project-permissions", variables.project_id]);

      // Optimistically update to the new value
      if (previousPermissions) {
        const newPermission: ProjectPermissionRecord = {
          project_id: variables.project_id,
          user_id: variables.user_id,
          role: variables.role,
          granted_at: new Date().toISOString(),
        };

        // Check if permission already exists (update) or is new (insert)
        const existingIndex = previousPermissions.findIndex(p => p.user_id === variables.user_id);
        let optimisticPermissions;
        
        if (existingIndex >= 0) {
          // Update existing permission
          optimisticPermissions = [...previousPermissions];
          optimisticPermissions[existingIndex] = newPermission;
        } else {
          // Add new permission
          optimisticPermissions = [...previousPermissions, newPermission];
        }

        queryClient.setQueryData(["project-permissions", variables.project_id], optimisticPermissions);
      }

      // Return a context object with the snapshotted value
      return { previousPermissions };
    },
    onError: (err, variables, context) => {
      // If the mutation fails, use the context returned from onMutate to roll back
      if (context?.previousPermissions) {
        queryClient.setQueryData(["project-permissions", variables.project_id], context.previousPermissions);
      }
    },
    onSettled: (data, error, variables) => {
      // Always refetch after error or success to ensure we have the latest data
      queryClient.invalidateQueries({
        queryKey: ["project-permissions", variables.project_id],
      });
      
      // Also invalidate user's project list
      queryClient.invalidateQueries({
        queryKey: ["tenants"],
      });
    },
  });
}

export function useRevokeProjectPermission() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ projectId, userId }: { projectId: string; userId: string }) =>
      revokeProjectPermission(projectId, userId),
    onMutate: async (variables) => {
      // Cancel any outgoing refetches
      await queryClient.cancelQueries({ queryKey: ["project-permissions", variables.projectId] });

      // Snapshot the previous value
      const previousPermissions = queryClient.getQueryData<ProjectPermissionRecord[]>(["project-permissions", variables.projectId]);

      // Optimistically update by removing the permission
      if (previousPermissions) {
        const optimisticPermissions = previousPermissions.filter(p => p.user_id !== variables.userId);
        queryClient.setQueryData(["project-permissions", variables.projectId], optimisticPermissions);
      }

      // Return a context object with the snapshotted value
      return { previousPermissions };
    },
    onError: (err, variables, context) => {
      // If the mutation fails, use the context returned from onMutate to roll back
      if (context?.previousPermissions) {
        queryClient.setQueryData(["project-permissions", variables.projectId], context.previousPermissions);
      }
    },
    onSettled: (_, error, variables) => {
      // Always refetch after error or success to ensure we have the latest data
      queryClient.invalidateQueries({
        queryKey: ["project-permissions", variables.projectId],
      });
      
      // Also invalidate user's project list
      queryClient.invalidateQueries({
        queryKey: ["tenants"],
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
          console.log('Project permission change detected:', payload);
          
          // Immediately refetch the user's projects for instant updates
          queryClient.refetchQueries({
            queryKey: ["tenants", tenantId, "projects", "for-user", userId],
          });
          
          // Also invalidate to ensure cache consistency
          queryClient.invalidateQueries({
            queryKey: ["tenants", tenantId, "projects", "for-user", userId],
          });
        }
      )
      .subscribe();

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
    refetchInterval: 500, // Poll every 500ms for faster updates
    refetchIntervalInBackground: true,
    staleTime: 0, // Always consider data stale for immediate updates
  });
}
