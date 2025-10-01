"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  getProjectPermissions,
  upsertProjectPermission,
  revokeProjectPermission,
  getProjectsForUserInTenant,
} from "@/actions/projectPermissions";
import type { ProjectPermissionRecord, Project } from "@/types/types";

export function useProjectPermissions(projectId: string) {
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
      // Invalidate the affected project's permission list
      queryClient.invalidateQueries({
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
      queryClient.invalidateQueries({
        queryKey: ["project-permissions", projectId],
      });
    },
  });
}

export function useTenantProjectsForUser(tenantId: string, userId: string) {
  return useQuery<Project[]>({
    queryKey: ["tenants", tenantId, "projects", "for-user", userId],
    queryFn: () => getProjectsForUserInTenant(tenantId, userId),
    enabled: !!tenantId && !!userId,
  });
}
