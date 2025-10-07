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

  // Set up real-time subscription for credential permissions
  useEffect(() => {
    if (!credentialId) return;

    // Since real-time has RLS issues, let's use polling as a more reliable fallback
    const pollInterval = setInterval(() => {
      queryClient.refetchQueries({
        queryKey: ["permissions", credentialId],
      });
    }, 1000); // Poll every 1 second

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
          // Force immediate refetch
          queryClient.refetchQueries({
            queryKey: ["permissions", credentialId],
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
        clearInterval(pollInterval);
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
  });

  const createPermissionMutation = useMutation({
    mutationFn: (data: {
      user_id: string;
      credential_id: string;
      can_view: boolean;
      can_edit: boolean;
      can_delete: boolean;
    }) => createPermission(data),
    onSuccess: (data) => {
      // Invalidate multiple related queries immediately
      queryClient.invalidateQueries({
        queryKey: ["permissions", credentialId],
      });
      
      // Also invalidate tenant cache to update user lists
      queryClient.invalidateQueries({
        queryKey: ["tenants"],
      });
      
      // Force refetch immediately
      queryClient.refetchQueries({
        queryKey: ["permissions", credentialId],
      });
      
      toast.success("Permission granted successfully");
    },
    onError: (error: Error) => {
      toast.error(error.message || "Failed to grant permission");
    },
  });

  const updatePermissionMutation = useMutation({
    mutationFn: (data: {
      id: string;
      updates: { can_view: boolean; can_edit: boolean; can_delete: boolean };
    }) => updatePermission(data.id, data.updates),
    onSuccess: (data) => {
      // Invalidate multiple related queries immediately
      queryClient.invalidateQueries({
        queryKey: ["permissions", credentialId],
      });
      
      // Also invalidate tenant cache
      queryClient.invalidateQueries({
        queryKey: ["tenants"],
      });
      
      // Force refetch immediately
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
    onSuccess: () => {
      // Invalidate multiple related queries immediately
      queryClient.invalidateQueries({
        queryKey: ["permissions", credentialId],
      });
      
      // Also invalidate tenant cache
      queryClient.invalidateQueries({
        queryKey: ["tenants"],
      });
      
      // CRITICAL: Invalidate all project credentials queries since user may lose access to credentials
      queryClient.invalidateQueries({
        predicate: (query) => {
          return query.queryKey[0] === 'projects' && query.queryKey[2] === 'credentials'
        }
      });
      
      // Force refetch immediately
      queryClient.refetchQueries({
        queryKey: ["permissions", credentialId],
      });
      
      // Force refetch all project credentials immediately
      queryClient.refetchQueries({
        predicate: (query) => {
          return query.queryKey[0] === 'projects' && query.queryKey[2] === 'credentials'
        }
      });
      
      toast.success("Permission removed successfully");
    },
    onError: (error: Error) => {
      toast.error(error.message || "Failed to remove permission");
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
