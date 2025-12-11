"use client";

import { useEffect } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  createPermission,
  deletePermission,
  getPermissions,
  updatePermission,
} from "@/actions/credentials";
import { supabase } from "@/lib/supabase";
import { PermissionRecord } from "@/types/types";

export type Profile = {
  id: string;
  email: string;
  full_name: string;
};

export type PermissionWithUser = PermissionRecord & {
  profiles?: Profile;
};

type UsePermissionsResult = {
  permissions: PermissionWithUser[];
  isLoading: boolean;
  createPermission: (data: {
    user_id: string;
    credential_id: string;
    can_view: boolean;
    can_edit: boolean;
    can_delete: boolean;
    optimisticProfile?: {
      email: string;
      full_name: string;
    };
  }) => Promise<PermissionRecord>;
  updatePermission: (data: {
    id: string;
    updates: {
      can_view: boolean;
      can_edit: boolean;
      can_delete: boolean;
    };
  }) => Promise<PermissionRecord>;
  deletePermission: (id: string) => Promise<void>;
  isCreating: boolean;
  isUpdating: boolean;
  isDeleting: boolean;
};

export function usePermissions(
  credentialId: string,
  projectId: string
): UsePermissionsResult {
  const queryClient = useQueryClient();

  // Minimal real-time subscription
  useEffect(() => {
    if (!credentialId) return;

    // Only use real-time subscription
    const channel = supabase
      .channel(`permissions-${credentialId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'credential_permissions',
          filter: `credential_id=eq.${credentialId}`
        },
        (payload) => {
          queryClient.invalidateQueries({
            queryKey: ["permissions", credentialId],
          });
        }
      )
      .subscribe();

    return () => {
      try {
        supabase.removeChannel(channel);
      } catch (error) {
        console.error('Error removing credential permissions channel:', error);
      }
    };
  }, [credentialId, queryClient]);

  const { data: permissions = [], isLoading } = useQuery({
    queryKey: ["permissions", credentialId],
    queryFn: async (): Promise<PermissionWithUser[]> => {
      const data = await getPermissions(credentialId, projectId);

      // Transform the data to match the PermissionWithUser type
      return data.map((perm) => ({
        id: perm.id,
        user_id: perm.user_id,
        credential_id: perm.credential_id || credentialId,
        can_view: Boolean(perm.can_view),
        can_edit: Boolean(perm.can_edit),
        can_delete: Boolean(perm.can_delete),
        created_at: String(perm.created_at ?? ""),
        updated_at: String(perm.updated_at ?? ""),
        profiles: perm.profiles
          ? {
            id: String(perm.profiles.id),
            email: String(perm.profiles.email ?? ""),
            full_name: String(perm.profiles.full_name ?? ""),
          }
          : undefined,
      }));
    },
    enabled: !!credentialId && !!projectId,
    staleTime: 30000,
    refetchOnWindowFocus: false,
    refetchOnMount: false,
  });

  const createPermissionMutation = useMutation({
    mutationFn: (data: {
      user_id: string;
      credential_id: string;
      can_view: boolean;
      can_edit: boolean;
      can_delete: boolean;
      optimisticProfile?: {
        email: string;
        full_name: string;
      }
    }) => {
      // Destructure to remove optimisticProfile before sending to API
      const { optimisticProfile, ...apiData } = data;
      return createPermission(apiData);
    },
    onMutate: async (variables) => {
      await queryClient.cancelQueries({ queryKey: ["permissions", credentialId] });
      const previousPermissions = queryClient.getQueryData<PermissionWithUser[]>(["permissions", credentialId]);

      if (previousPermissions) {
        const optimisticPermission: PermissionWithUser = {
          id: `temp-${Date.now()}`,
          user_id: variables.user_id,
          credential_id: variables.credential_id,
          can_view: variables.can_view,
          can_edit: variables.can_edit,
          can_delete: variables.can_delete,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
          profiles: variables.optimisticProfile ? {
            id: variables.user_id,
            email: variables.optimisticProfile.email,
            full_name: variables.optimisticProfile.full_name
          } : undefined
        };

        queryClient.setQueryData<PermissionWithUser[]>(
          ["permissions", credentialId],
          (old) => old ? [...old, optimisticPermission] : [optimisticPermission]
        );
      }
      return { previousPermissions };
    },
    onError: (error, variables, context) => {
      if (context?.previousPermissions) {
        queryClient.setQueryData(["permissions", credentialId], context.previousPermissions);
      }
      toast.error(error.message || "Failed to grant permission");
    },
    onSuccess: (data, variables) => {
      // Replace optimistic data with real data if needed, but invalidation is safer
      queryClient.invalidateQueries({ queryKey: ["permissions", credentialId] });
      queryClient.invalidateQueries({ queryKey: ["tenants"] });
      toast.success("Permission granted successfully");
    },
  });

  const updatePermissionMutation = useMutation({
    mutationFn: (data: {
      id: string;
      updates: { can_view: boolean; can_edit: boolean; can_delete: boolean };
    }) => updatePermission(data.id, data.updates),
    onSuccess: (data) => {
      queryClient.invalidateQueries({
        queryKey: ["permissions", credentialId],
      });
      queryClient.invalidateQueries({
        queryKey: ["tenants"],
      });
      queryClient.refetchQueries({
        queryKey: ["permissions", credentialId],
      });
      toast.success("Permission updated successfully");
    },
    onError: (error: Error) => {
      toast.error(error.message || "Failed to update permission");
    },
  });

  const deletePermissionMutation = useMutation({
    mutationFn: (id: string) => deletePermission(id, credentialId),
    onMutate: async (id) => {
      await queryClient.cancelQueries({ queryKey: ["permissions", credentialId] });
      const previousPermissions = queryClient.getQueryData<PermissionWithUser[]>(["permissions", credentialId]);

      if (previousPermissions) {
        queryClient.setQueryData<PermissionWithUser[]>(
          ["permissions", credentialId],
          (old) => old ? old.filter(p => p.id !== id) : []
        );
      }
      return { previousPermissions };
    },
    onError: (error, id, context) => {
      if (context?.previousPermissions) {
        queryClient.setQueryData(["permissions", credentialId], context.previousPermissions);
      }
      toast.error(error.message || "Failed to remove permission");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tenants"] });
      // Invalidate project credentials
      queryClient.invalidateQueries({
        predicate: (query) => {
          return query.queryKey[0] === 'projects' && query.queryKey[2] === 'credentials'
        }
      });
      // Also invalidate permissions to be sure
      queryClient.invalidateQueries({ queryKey: ["permissions", credentialId] });
      toast.success("Permission removed successfully");
    },
  });

  return {
    permissions: Array.isArray(permissions) ? permissions : [],
    isLoading,
    createPermission:
      createPermissionMutation.mutateAsync as unknown as UsePermissionsResult["createPermission"],
    updatePermission:
      updatePermissionMutation.mutateAsync as unknown as UsePermissionsResult["updatePermission"],
    deletePermission:
      deletePermissionMutation.mutateAsync as unknown as UsePermissionsResult["deletePermission"],
    isCreating: createPermissionMutation.isPending,
    isUpdating: updatePermissionMutation.isPending,
    isDeleting: deletePermissionMutation.isPending,
  };
}
