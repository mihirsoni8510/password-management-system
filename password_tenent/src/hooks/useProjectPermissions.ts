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

          queryClient.refetchQueries({
            queryKey: ["project-permissions", projectId],
          });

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
      await queryClient.cancelQueries({ queryKey: ["project-permissions", variables.project_id] });

      const previousPermissions = queryClient.getQueryData<ProjectPermissionRecord[]>(["project-permissions", variables.project_id]);

      // Optimistically update to the new value
      if (previousPermissions) {
        const newPermission: ProjectPermissionRecord = {
          project_id: variables.project_id,
          user_id: variables.user_id,
          role: variables.role,
          granted_at: new Date().toISOString(),
        };


        const existingIndex = previousPermissions.findIndex(p => p.user_id === variables.user_id);
        let optimisticPermissions;

        if (existingIndex >= 0) {

          optimisticPermissions = [...previousPermissions];
          optimisticPermissions[existingIndex] = newPermission;
        } else {

          optimisticPermissions = [...previousPermissions, newPermission];
        }

        queryClient.setQueryData(["project-permissions", variables.project_id], optimisticPermissions);
      }


      return { previousPermissions };
    },
    onError: (err, variables, context) => {

      if (context?.previousPermissions) {
        queryClient.setQueryData(["project-permissions", variables.project_id], context.previousPermissions);
      }
    },
    onSettled: (data, error, variables) => {

      queryClient.invalidateQueries({
        queryKey: ["project-permissions", variables.project_id],
      });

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

      await queryClient.cancelQueries({ queryKey: ["project-permissions", variables.projectId] });

      const previousPermissions = queryClient.getQueryData<ProjectPermissionRecord[]>(["project-permissions", variables.projectId]);

      if (previousPermissions) {
        const optimisticPermissions = previousPermissions.filter(p => p.user_id !== variables.userId);
        queryClient.setQueryData(["project-permissions", variables.projectId], optimisticPermissions);
      }

      return { previousPermissions };
    },
    onError: (err, variables, context) => {

      if (context?.previousPermissions) {
        queryClient.setQueryData(["project-permissions", variables.projectId], context.previousPermissions);
      }
    },
    onSettled: (_, error, variables) => {

      queryClient.invalidateQueries({
        queryKey: ["project-permissions", variables.projectId],
      });

      queryClient.invalidateQueries({
        queryKey: ["tenants"],
      });
    },
  });
}

export function useTenantProjectsForUser(tenantId: string, userId: string) {
  const queryClient = useQueryClient();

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
          queryClient.refetchQueries({
            queryKey: ["tenants", tenantId, "projects", "for-user", userId],
          });

          queryClient.invalidateQueries({
            queryKey: ["tenants", tenantId, "projects", "for-user", userId],
          });
        }
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'projects',
          filter: `tenant_id=eq.${tenantId}`
        },
        () => {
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

    refetchIntervalInBackground: false,
    staleTime: 0,
  });
}

// Helper useEffect extension for projects table
// ... (I will inline it into the existing useEffect for simplicity)
