import { useEffect } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { 
  getCredentials, 
  createCredential, 
  updateCredential, 
  deleteCredential, 
  getCredential,
  createPermission,
  updatePermission,
  deletePermission
} from '@/actions/credentials'
import { supabase } from '@/lib/supabase'
import type { Credential } from '@/types/types'

// Type for Supabase real-time payload
type PermissionPayload = {
  credential_id?: string;
  user_id?: string;
  id?: string;
}

export function useCredentials(projectId: string) {
  const queryClient = useQueryClient();
  
  const { data: credentials = [], isLoading, error, refetch } = useQuery<Credential[], Error>({
    queryKey: ['projects', projectId, 'credentials'],
    queryFn: () => getCredentials(projectId) as Promise<Credential[]>,
    enabled: !!projectId,
  });

  useEffect(() => {
    if (!projectId) return;

    // Subscribe to credentials changes
    const credentialsChannel = supabase
      .channel(`credentials_changes_${projectId}`)
      .on('postgres_changes', 
        {
          event: '*',
          schema: 'public',
          table: 'credentials',
          filter: `project_id=eq.${projectId}`
        },
        (payload) => {
         
          queryClient.invalidateQueries({ queryKey: ['projects', projectId, 'credentials'] });
        }
      )
      .subscribe((status) => {
      
      });

    // Subscribe to permissions changes - use project-based filter instead of credential-based
    const permissionsChannel = supabase
      .channel(`permissions_changes_${projectId}`)
      .on('postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'credential_permissions'
          // Remove the filter to listen to all permission changes, we'll filter in the callback
        },
        (payload) => {
       
          // Always invalidate project credentials when any permission changes
          queryClient.invalidateQueries({ queryKey: ['projects', projectId, 'credentials'] });
          // Also invalidate individual credential queries
          const newRecord = payload.new as PermissionPayload | null;
          const oldRecord = payload.old as PermissionPayload | null;
          if (newRecord?.credential_id) {
            queryClient.invalidateQueries({ queryKey: ['credentials', newRecord.credential_id] });
          }
          if (oldRecord?.credential_id) {
            queryClient.invalidateQueries({ queryKey: ['credentials', oldRecord.credential_id] });
          }
        }
      )
      .subscribe((status) => {
       
      });

    return () => {
      // Clean up subscriptions
      supabase.removeChannel(credentialsChannel);
      supabase.removeChannel(permissionsChannel);
    };
  }, [projectId, queryClient]); 

  return { data: credentials, isLoading, error, refetch };
}

export function useCredential(credentialId: string) {
  return useQuery<Credential, Error>({
    queryKey: ['credentials', credentialId],
    queryFn: () => getCredential(credentialId) as Promise<Credential>,
    enabled: !!credentialId,
  })
}

export function useCreateCredential() {
  const queryClient = useQueryClient()
  
  return useMutation<Credential, Error, Omit<Credential, 'id' | 'created_at' | 'updated_at' | 'created_by' | 'updated_by'>>({
    mutationFn: (data) => createCredential(data) as Promise<Credential>,
    onSuccess: (data) => {
      // Immediate cache update for faster UI response
      queryClient.setQueryData(
        ['projects', data.project_id, 'credentials'],
        (old: Credential[] | undefined) => {
          if (!old) return [data]
          return [...old, data]
        }
      )
      
      // Also invalidate to ensure fresh data
      queryClient.invalidateQueries({ 
        queryKey: ['projects', data.project_id, 'credentials'] 
      })
    },
  })
}

export function useUpdateCredential() {
  const queryClient = useQueryClient()
  
  return useMutation<Credential, Error, { id: string } & Parameters<typeof updateCredential>[1]>({
    mutationFn: async ({ id, ...updates }) => {
      return updateCredential(id, updates) as Promise<Credential>
    },
    onSuccess: (data) => {
      // Immediate cache update for faster UI response
      queryClient.setQueryData(['credentials', data.id], data)
      queryClient.setQueryData(
        ['projects', data.project_id, 'credentials'],
        (old: Credential[] | undefined) => {
          if (!old) return [data]
          return old.map(cred => cred.id === data.id ? data : cred)
        }
      )
      
      // Also invalidate to ensure fresh data
      queryClient.invalidateQueries({ queryKey: ['credentials', data.id] })
      queryClient.invalidateQueries({ 
        queryKey: ['projects', data.project_id, 'credentials'] 
      })
    },
  })
}

export function useDeleteCredential() {
  const queryClient = useQueryClient()
  
  return useMutation<
    void, 
    Error, 
    { id: string; projectId: string },
    { previousCredentials: unknown; projectId: string }
  >({
    mutationFn: ({ id, projectId }) => deleteCredential(id, projectId) as Promise<void>,
    // Optimistic update - immediately remove from UI
    onMutate: async ({ id, projectId }) => {
      // Cancel any outgoing refetches (so they don't overwrite our optimistic update)
      await queryClient.cancelQueries({ 
        queryKey: ['projects', projectId, 'credentials'] 
      })

      // Snapshot the previous value
      const previousCredentials = queryClient.getQueryData(['projects', projectId, 'credentials'])

      // Optimistically update to remove the credential
      queryClient.setQueryData(
        ['projects', projectId, 'credentials'],
        (old: Credential[] | undefined) => {
          if (!old) return []
          return old.filter((credential) => credential.id !== id)
        }
      )

      // Return a context object with the snapshotted value
      return { previousCredentials, projectId }
    },
    onError: (err, { projectId }, context) => {
      // If the mutation fails, use the context returned from onMutate to roll back
      if (context?.previousCredentials) {
        queryClient.setQueryData(
          ['projects', projectId, 'credentials'],
          context.previousCredentials
        )
      }
    },
    onSettled: (_, __, { projectId }) => {
      // Always refetch after error or success to ensure we have the latest data
      queryClient.invalidateQueries({ 
        queryKey: ['projects', projectId, 'credentials'] 
      })
    },
  })
}

export function useCreatePermission() {
  const queryClient = useQueryClient()
  
  return useMutation({
    mutationFn: createPermission,
    onSuccess: (data) => {
      // Invalidate multiple related queries immediately
      queryClient.invalidateQueries({ 
        queryKey: ['credentials', data.credential_id] 
      })
      
      // Invalidate all project credentials queries since we don't have project_id in permission data
      queryClient.invalidateQueries({
        predicate: (query) => {
          return query.queryKey[0] === 'projects' && query.queryKey[2] === 'credentials'
        }
      })
      
      // Also invalidate tenant queries to update user lists
      queryClient.invalidateQueries({
        queryKey: ['tenants']
      })
      
      // Force refetch immediately
      queryClient.refetchQueries({
        queryKey: ['credentials', data.credential_id]
      })
      // Refetch all project credentials queries
      queryClient.refetchQueries({
        predicate: (query) => {
          return query.queryKey[0] === 'projects' && query.queryKey[2] === 'credentials'
        }
      })
    },
  })
}

export function useUpdatePermission() {
  const queryClient = useQueryClient()
  
  return useMutation({
    mutationFn: ({ id, ...updates }: { id: string } & Parameters<typeof updatePermission>[1]) => 
      updatePermission(id, updates),
    onSuccess: (data) => {
      // Invalidate multiple related queries immediately
      queryClient.invalidateQueries({ 
        queryKey: ['credentials', data.credential_id] 
      })
      
      // Invalidate all project credentials queries since we don't have project_id in permission data
      queryClient.invalidateQueries({
        predicate: (query) => {
          return query.queryKey[0] === 'projects' && query.queryKey[2] === 'credentials'
        }
      })
      
      // Also invalidate tenant queries to update user lists
      queryClient.invalidateQueries({
        queryKey: ['tenants']
      })
      
      // Force refetch immediately
      queryClient.refetchQueries({
        queryKey: ['credentials', data.credential_id]
      })
      // Refetch all project credentials queries
      queryClient.refetchQueries({
        predicate: (query) => {
          return query.queryKey[0] === 'projects' && query.queryKey[2] === 'credentials'
        }
      })
    },
  })
}
